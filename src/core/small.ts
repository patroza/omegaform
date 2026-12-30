import { Equal, Match, Predicate, Result, Schema, SchemaAST as AST, type SchemaIssue } from "effect"
import { declaredDefault } from "./draft.ts"
import type { Engine } from "./engine.ts"
import {
  annotation,
  defined,
  type FieldMeta,
  isDeclared,
  lengthsOf,
  lookup,
  type Node,
  refusesEmpty
} from "./meta.ts"
import {
  type CheckText,
  type English,
  englishText,
  formatWith,
  type IssueText,
  lengthText,
  say,
  type Translation,
  translationIn,
  type ValidationIssue,
  written
} from "./messages.ts"
import { around, child, contains, get, has, remove, set } from "./path.ts"
import type { FormState } from "./state.ts"

type Leaf = Omit<Extract<FieldMeta, { readonly type: "unknown" }>, "type">

/** What a control knows about the type it edits. Text and booleans are always known. */
export interface Knows {
  /** The field, or `undefined` when the type is another one. `literals` are set when the schema lists its values. */
  readonly read: (
    ast: AST.AST,
    leaf: Leaf,
    literals: ReadonlyArray<AST.LiteralValue> | undefined
  ) => FieldMeta | undefined
  readonly english?: English
  readonly check?: CheckText
  /** What to say about a value of another type. */
  readonly expected?: (input: unknown) => IssueText
}

const absent: unique symbol = Symbol("absent")

interface End {
  readonly ast: AST.AST
  /** The schema of this member alone. */
  readonly codec: AST.AST
  readonly title: string | undefined
  readonly format: string | undefined
  readonly date: boolean
  readonly secret: boolean
}

const encodedEnd = (ast: AST.AST): AST.AST =>
  ast.encoding === undefined ? ast : encodedEnd(ast.encoding[ast.encoding.length - 1]!.to)

/** The encoded side of a field: one member, or those of its union. */
const endsOf = (declared: AST.AST): ReadonlyArray<End> => {
  const go = (ast: AST.AST, before: Omit<End, "ast">): ReadonlyArray<End> => {
    const seen = {
      codec: before.codec,
      title: before.title ?? annotation("title")(ast),
      format: before.format ?? annotation("format")(ast),
      date: before.date || isDeclared(ast, "effect/schema/Date"),
      secret: before.secret || isDeclared(ast, "effect/schema/Redacted")
    }
    if (ast.encoding !== undefined) return go(ast.encoding[ast.encoding.length - 1]!.to, seen)
    return AST.isUnion(ast)
      ? ast.types.flatMap((type) => go(type, { ...seen, codec: type }))
      : [{ ...seen, ast }]
  }
  return go(declared, { codec: declared, title: undefined, format: undefined, date: false, secret: false })
}

const parts = {
  choice: "`radio: OmegaForm.part.radio`",
  date: "`date: OmegaForm.part.date`",
  email: "`email: OmegaForm.part.email`",
  list: "`rows: OmegaForm.part.rows` or `checkboxes: OmegaForm.part.checkboxes`",
  number: "`number: OmegaForm.part.number`",
  other: "`shapes: OmegaForm.part.shapes`"
}

const isNullish = ({ ast }: End) => AST.isNull(ast) || AST.isUndefined(ast)

const describeWith = (known: ReadonlyArray<Knows>): Engine["describe"] => (schema, name, inputs) => {
  const refuse = (path: string, part: keyof typeof parts): never => {
    const where = path === "" ? "the schema" : `"${path}"`
    throw new Error(`OmegaForm ${name}: ${where} needs a part this form doesn't name: ${parts[part]}`)
  }
  const read = (one: End, base: Omit<Leaf, "secret">, path: string, literals?: ReadonlyArray<AST.LiteralValue>): Node => {
    const { ast, codec, date, format, secret } = one
    if (literals === undefined && AST.isObjects(ast) && ast.indexSignatures.length === 0 && !secret) {
      const fields = ast.propertySignatures.map(({ name, type }) => {
        const key = String(name)
        return [key, describe(type, child(path, key))] as const
      })
      return { ...base, type: "struct", objects: ast, fields: Object.fromEntries(fields) }
    }
    const leaf: Leaf = { ...base, secret: secret ? { wrapped: false, label: undefined } : undefined }
    if (date) return refuse(path, "date")
    if (AST.isString(ast)) {
      // Nothing in the type of the field says it, so only `make` can.
      if (format === "email" && inputs !== undefined && !Object.hasOwn(inputs, "email")) return refuse(path, "email")
      const length = lengthsOf(ast)
      const required = base.required && (refusesEmpty(codec, "") ?? (length.minLength ?? 0) > 0)
      return { ...leaf, type: "string", required, ...length, ...defined({ format }) }
    }
    if (AST.isBoolean(ast)) return { ...leaf, type: "boolean" }
    // A message about a number shows what people typed, which a secret must not.
    for (const { read } of secret ? [] : known) {
      const found = read(ast, leaf, literals)
      if (found !== undefined) return found
    }
    if (literals !== undefined) return refuse(path, "choice")
    return refuse(path, secret ? "other" : AST.isNumber(ast) ? "number" : AST.isArrays(ast) ? "list" : "other")
  }
  const describe = (declared: AST.AST, path: string): Node => {
    const ends = endsOf(declared)
    const members = ends.filter((end) => !isNullish(end))
    const [first] = members
    if (first === undefined) return refuse(path, "other")
    const nullable = ends.some(({ ast }) => AST.isUndefined(ast))
      ? "undefined"
      : members.length < ends.length ? "null" : false
    const optionalKey = AST.isOptional(encodedEnd(declared))
    const base = {
      ast: declared,
      optionalKey,
      nullable,
      required: !optionalKey && nullable === false,
      title: members.every(({ title }) => title === first.title) ? first.title : undefined
    } as const
    const literals = members.flatMap(({ ast }) => AST.isLiteral(ast) ? [ast.literal] : [])
    if (literals.length === members.length) return read(first, base, path, literals)
    return members.length === 1 ? read(first, base, path) : refuse(path, "other")
  }
  return describe(schema.ast, "")
}

const emptyByType = (node: Node): unknown => node.type === "string" ? "" : node.type === "boolean" ? false : absent

const fresh = (node: Node): unknown => {
  const declared = declaredDefault(node)
  if (declared !== undefined) return fill(node, declared.value)
  if (node.optionalKey) return absent
  if (node.nullable !== false) return node.nullable === "null" ? null : undefined
  return node.type === "struct" ? fill(node, {}) : emptyByType(node)
}

/** Gives the fields `value` lacks their initial values, at any depth. */
const fill = (node: Node | undefined, value: unknown): unknown => {
  if (node?.type !== "struct" || !Predicate.isObject(value)) return value
  const filled = Object.entries(node.fields)
    .map(([key, field]) => [key, Object.hasOwn(value, key) ? fill(field, value[key]) : fresh(field)] as const)
    .filter(([, held]) => held !== absent)
  return { ...value, ...Object.fromEntries(filled) }
}

const startFrom = (draft: unknown): FormState => ({
  draft,
  baseline: draft,
  submitted: false,
  edited: [],
  rowKeys: {},
  nextKey: 0,
  blanks: [],
  startBlanks: []
})

const init: Engine["init"] = (root, initial = {}) => startFrom(fill(root, initial))

const isEmpty = (node: Node | undefined, value: unknown) =>
  value === undefined || value === null || (value === "" && !(node?.type === "select" && node.options.includes("")))

/** What an emptied field holds, as `emptyValue` says for every type. */
const emptied = (node: Node | undefined): unknown => {
  if (node === undefined) return absent
  if (node.nullable === "null") return null
  if (node.optionalKey) return absent
  return node.nullable === "undefined" ? undefined : emptyByType(node)
}

const change: Engine["change"] = (root, state, path, given) => {
  const { draft } = state
  const node = lookup(root, path)
  const value = isEmpty(node, given) ? emptied(node) : fill(node, given)
  if (value === absent ? !has(draft, path) : has(draft, path) && Equal.equals(get(draft, path), value)) return state
  const next = value === absent ? remove(draft, path) : set(draft, path, value)
  // A struct the write brought into being gets its other fields too.
  const made = around(path).slice(0, -1).find((outer) => !Predicate.isObject(get(draft, outer)))
  return {
    ...state,
    draft: made === undefined ? next : set(next, made, fill(lookup(root, made), get(next, made))),
    edited: [...state.edited.filter((name) => !contains(path, name)), path]
  }
}

const decodeOptions: AST.ParseOptions = { errors: "all", reportInput: true }

const issuesWith = (known: ReadonlyArray<Knows>): Engine["issuesFor"] => (schema, root) => {
  const leafText = (issue: SchemaIssue.Leaf, path: string): IssueText =>
    Match.value(issue).pipe(
      Match.tags({
        MissingKey: () => say("validation.empty"),
        InvalidType: ({ ast, input }) => {
          if (input === undefined || AST.isString(ast)) return say("validation.empty")
          if (AST.isBoolean(ast)) return say("validation.not_a_valid", { type: "boolean" })
          return AST.isNumber(ast) ? expected(input) : say("validation.not_a_valid")
        },
        InvalidValue: () => {
          const node = lookup(root, path)
          return node?.type === "string" && node.format === "email"
            ? say("validation.email.invalid")
            : say("validation.not_a_valid")
        }
      }),
      Match.orElse(() => say("validation.not_a_valid"))
    )
  const expected = (input: unknown) =>
    known.find((one) => one.expected !== undefined)?.expected?.(input) ?? say("validation.not_a_valid")
  const checked: CheckText = (issue) =>
    known.reduce<IssueText | undefined>((found, { check }) => found ?? check?.(issue), lengthText(issue))
  const collect = (
    issue: SchemaIssue.Issue,
    path: string,
    override: IssueText | undefined,
    translation: Translation
  ): ReadonlyArray<ValidationIssue> => {
    const text = override ?? written(issue, translation)
    return Match.value(issue).pipe(
      Match.tags({
        Pointer: (pointer) => collect(pointer.issue, pointer.path.map(String).reduce(child, path), text, translation),
        Encoding: (encoding) => collect(encoding.issue, path, text, {}),
        Composite: (composite) => composite.issues.flatMap((inner) => collect(inner, path, text, translation)),
        Filter: (filter) =>
          collect(filter.issue, path, text ?? checked(filter), translationIn(filter.filter.annotations)),
        AnyOf: (anyOf): ReadonlyArray<ValidationIssue> => {
          if (text !== undefined) return [{ path, ...text }]
          const { types } = anyOf.ast
          if (types.every(AST.isLiteral)) {
            const message = types.map(({ literal }) => literal).join(", ")
            return [{ path, ...say("validation.not_a_valid", { type: "select", message }) }]
          }
          if (anyOf.issues.length > 0) return anyOf.issues.flatMap((inner) => collect(inner, path, undefined, translation))
          const isNumber = lookup(root, path)?.type === "number"
          return [{ path, ...(isNumber ? expected(anyOf.input) : say("validation.not_a_valid")) }]
        }
      }),
      Match.orElse((leaf) => [{ path, ...(text ?? leafText(leaf, path)) }])
    )
  }
  const decode = Schema.decodeUnknownResult(schema)
  return (draft) =>
    Result.mapError(decode(draft, decodeOptions), ({ issue }) => collect(issue, "", undefined, {}))
}

/** Reads text, booleans and structs of them, and what `known` adds. Anything else is refused by name in `make`. */
export const smallEngine = (known: ReadonlyArray<Knows>): Engine => ({
  describe: describeWith(known),
  init,
  change,
  reset: ({ baseline }) => startFrom(baseline),
  issuesFor: issuesWith(known),
  values: (draft) => draft,
  format: formatWith(Object.assign({}, englishText, ...known.map(({ english }) => english)))
})

