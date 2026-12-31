import { Exit, Predicate, Schema, SchemaAST as AST, SchemaGetter, SchemaTransformation } from "effect"
import { memoize } from "effect/Function"

/** What a form reads of a schema: how it gets from the declared property to the value a control edits. */

// SAFETY: Effect declares `representation`, on declarations and filters, as `{ id, payload }`: the generic map of
// annotations doesn't carry that type. Whatever a schema of its own writes there, the readers only read properties.
export const representation = (annotated: { readonly annotations?: Schema.Annotations.Annotations | undefined }) =>
  annotated.annotations?.["representation"] as { readonly id: string; readonly payload: unknown } | undefined

export const isDeclared = (ast: AST.AST, id: string): ast is AST.Declaration =>
  AST.isDeclaration(ast) && representation(ast)?.id === id

export const isRedacted = (ast: AST.AST): ast is AST.Declaration => isDeclared(ast, "effect/schema/Redacted")

/** One value of a schema, followed down to its encoded side, with `Redacted` and `suspend` opened. */
export interface Source {
  /** From the property as declared to the value a form edits. In a member of a union, the union's come first. */
  readonly steps: ReadonlyArray<AST.AST>
  /** The last step. */
  readonly ast: AST.AST
  /** The schema that decodes the value itself, once a `Redacted` around it is opened. */
  readonly codec: AST.AST
}

const nextOf = (ast: AST.AST): AST.AST | undefined => {
  if (ast.encoding !== undefined) return ast.encoding[ast.encoding.length - 1]!.to
  if (AST.isSuspend(ast)) return ast.thunk()
  return isRedacted(ast) ? ast.typeParameters[0] : undefined
}

/** A `Redacted` the decoder expects already wrapped, so nothing in it is the field's own. */
const seals = (ast: AST.AST) => ast.encoding === undefined && isRedacted(ast)

export const sourceOf = memoize((declared: AST.AST): Source => {
  const steps = [declared]
  let [ast, codec] = [declared, declared]
  for (let next = nextOf(ast); next !== undefined; next = nextOf(ast)) {
    if (seals(ast)) codec = next
    ast = next
    steps.push(ast)
  }
  return { steps, ast, codec }
})

export const isSealed = ({ steps }: Source): boolean => steps.some(seals)

export const isSecret = ({ steps }: Source): boolean => steps.some(isRedacted)

/** The label the schema checks on the `Redacted` it decodes. */
export const labelOf = ({ steps }: Source): string | undefined => {
  for (const step of steps) {
    // SAFETY: Effect writes the options of `Schema.Redacted`, `{ label }`, or `null` as the payload of its declaration.
    const options = isRedacted(step) ? representation(step)?.payload as { readonly label?: string } | null : undefined
    if (options?.label !== undefined) return options.label
  }
  return undefined
}

export const isNullish = ({ ast }: Source): boolean => AST.isNull(ast) || AST.isUndefined(ast)

/** The members of a union, nested ones included. A union inside a `Redacted` stays whole: its null is a value. */
export const membersOf = (around: Source): ReadonlyArray<Source> =>
  AST.isUnion(around.ast)
    ? around.ast.types.flatMap((type) => {
        const own = sourceOf(type)
        const member = { ...own, steps: [...around.steps, ...own.steps] }
        return AST.isUnion(own.ast) && !isSealed(own) ? membersOf(member) : [member]
      })
    : [around]

/** Whether the text of a date goes through a decoding step as it is. */
const passesTextOn = ({ transformation }: AST.Link): boolean => {
  if (!SchemaTransformation.isTransformation(transformation)) return false
  const { decode } = transformation
  if (Predicate.isTagged(decode, "Passthrough")) return true
  // The one of Effect's defaults.
  if (!Predicate.isTagged(decode, "TransformOptionalEffect")) return false
  const sample = "2024-02-31"
  const step = Schema.Unknown.pipe(Schema.decodeTo(Schema.Unknown, { decode, encode: SchemaGetter.passthrough() }))
  const exit = Schema.decodeExit(Schema.make<Schema.Codec<unknown>>(step.ast))(sample)
  return Exit.isSuccess(exit) && exit.value === sample
}

const isIsoEncoding = (ast: AST.AST): boolean => {
  const links = ast.encoding ?? []
  const start = links.findLastIndex(({ transformation }) => transformation === SchemaTransformation.dateFromString)
  if (start >= 0) return links.slice(start + 1).every(passesTextOn)
  // A default around a union leaves its members on the decoded side.
  const members = AST.isUnion(ast) ? ast.types.map(sourceOf).filter((member) => !isNullish(member)) : []
  return members.length > 0 && members.every((member) => areIso(membersOf(member))) && links.every(passesTextOn)
}

/** Whether the text is the one of `Schema.DateFromString`. */
const isIso = ({ steps }: Source): boolean => {
  const encoded = steps.findLast(({ encoding }) => encoding !== undefined)
  return encoded !== undefined && isIsoEncoding(encoded)
}

export const areIso = (members: ReadonlyArray<Source>): boolean => {
  const present = members.filter((member) => !isNullish(member))
  return present.length > 0 && present.every(isIso)
}

/** The values of a literal or an enum. */
export const valuesIn = (ast: AST.AST): ReadonlyArray<AST.LiteralValue> | undefined =>
  AST.isLiteral(ast) ? [ast.literal] : AST.isEnum(ast) ? ast.enums.map(([, value]) => value) : undefined

export const literalsOf = (members: ReadonlyArray<Source>): ReadonlyArray<AST.LiteralValue> =>
  members.flatMap(({ ast }) => valuesIn(ast) ?? [])

export type LeafType = "string" | "number" | "boolean" | "date" | "select" | "unknown"

export const leafTypeOf = (source: Source): LeafType => {
  const { ast, steps } = source
  if (valuesIn(ast) !== undefined) return "select"
  const isDate = (AST.isString(ast) || AST.isDeclaration(ast))
    && steps.some((step) => isDeclared(step, "effect/schema/Date") || (step.encoding !== undefined && isIsoEncoding(step)))
  if (isDate) return "date"
  if (AST.isString(ast)) return "string"
  if (AST.isNumber(ast)) return "number"
  return AST.isBoolean(ast) ? "boolean" : "unknown"
}

/** What a value takes when it is one: what a control or a group of controls edits. */
export interface Kind {
  readonly source: Source
  /** The key may be missing. */
  readonly optional: boolean
  /** Which of the two the field itself takes, outside any `Redacted`. The first is what an emptied field holds. */
  readonly nothing: ReadonlyArray<null | undefined>
  readonly type: "struct" | "array" | "union" | "leaf"
  /** The struct itself, or the ones a union chooses from. */
  readonly structs: ReadonlyArray<AST.Objects>
  readonly list: AST.Arrays | undefined
  /** Everything else it takes. The first is the one a form draws. */
  readonly leaves: ReadonlyArray<Source>
}

// A secret is one value, whatever it holds, and a record has no fields to name.
const structIn = (source: Source): AST.Objects | undefined => {
  const { ast } = source
  const isRecord = AST.isObjects(ast) && ast.propertySignatures.length === 0 && ast.indexSignatures.length > 0
  return AST.isObjects(ast) && !isRecord && !isSecret(source) ? ast : undefined
}

// Rows after a repeated part have no fixed position, so a form can't address them.
const listIn = (source: Source): AST.Arrays | undefined =>
  AST.isArrays(source.ast) && source.ast.rest.length <= 1 && !isSecret(source) ? source.ast : undefined

const kinds = (source: Source, base: Pick<Kind, "optional" | "nothing">, members: ReadonlyArray<Source>): Kind => {
  const structs = members.flatMap((member) => structIn(member) ?? [])
  if (structs.length > 0 && (members.length === 1 || AST.isUnion(source.ast))) {
    const plain = members.filter((member) => structIn(member) === undefined)
    return {
      ...base,
      source,
      type: members.length === 1 ? "struct" : "union",
      structs,
      list: plain[0] && listIn(plain[0]),
      leaves: plain
    }
  }
  const lists = members.find(listIn)
  const isChoice = members.every(({ ast }) => valuesIn(ast) !== undefined)
  // A union shows the member that takes any value, not a literal before it.
  const drawn = lists ?? (isChoice ? undefined : members.find(({ ast }) => !AST.isLiteral(ast))) ?? members[0]
  return {
    ...base,
    source,
    type: lists === undefined ? "leaf" : "array",
    structs: [],
    list: lists && listIn(lists),
    leaves: drawn === undefined ? [] : [drawn, ...members.filter((member) => member !== drawn)]
  }
}

export const kindOf = memoize((declared: AST.AST): Kind => {
  const source = sourceOf(declared)
  const all = membersOf(source)
  const takes = (is: (ast: AST.AST) => boolean) => !isSealed(source) && all.some(({ ast }) => is(ast))
  const own = source.steps.find((step) => step.encoding === undefined)
  return kinds(
    source,
    {
      optional: own !== undefined && AST.isOptional(own),
      nothing: [...(takes(AST.isUndefined) ? [undefined] : []), ...(takes(AST.isNull) ? [null] : [])]
    },
    all.filter((member) => !isNullish(member))
  )
})

/** The fields a struct names. */
export const fieldsOf = memoize((struct: AST.Objects): ReadonlyArray<readonly [name: string, type: AST.AST]> =>
  struct.propertySignatures.flatMap(({ name, type }) => Predicate.isSymbol(name) ? [] : [[String(name), type] as const])
)

export const fieldIn = (struct: AST.Objects, name: string): AST.AST | undefined =>
  fieldsOf(struct).find(([key]) => key === name)?.[1]

/** The values of the literal `_tag` of a struct. Usually one. */
export const tagsOf = (struct: AST.Objects): ReadonlyArray<AST.LiteralValue> => {
  const tag = fieldIn(struct, "_tag")
  return tag === undefined ? [] : literalsOf(membersOf(sourceOf(tag)))
}

export const rowIn = (list: AST.Arrays | undefined, index: number): AST.AST | undefined =>
  list?.elements[index] ?? list?.rest[0]
