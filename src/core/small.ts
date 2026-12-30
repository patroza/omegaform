import { Equal, Predicate, Result, Schema, SchemaAST as AST, type SchemaIssue } from "effect"
import { declaredDefault } from "./draft.ts"
import type { Engine } from "./engine.ts"
import {
  annotation,
  defined,
  type FieldMeta,
  isDeclared,
  lengthsOf,
  type Node,
  refusesEmpty
} from "./meta.ts"
import { type CheckText, type English, type IssueText, type ValidationIssue, wordsOf } from "./messages.ts"
import { around, child, contains, get, has, segments } from "./path.ts"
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

/** The field at `path`: a small form has only structs around it. */
export const lookup = (root: Node, path: string): Node | undefined => {
  let node: Node | undefined = root
  for (const key of segments(path)) {
    node = node?.type === "struct" && Object.hasOwn(node.fields, key) ? node.fields[key] : undefined
  }
  return node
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
    return Predicate.isTagged(ast, "Union")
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
  other: "`shapes: OmegaForm.part.shapes`",
  texts: "`texts: OmegaForm.part.texts`"
}

const isNullish = ({ ast }: End) => Predicate.isTagged(ast, "Null") || Predicate.isTagged(ast, "Undefined")

const describeWith = (known: ReadonlyArray<Knows>, isWorded: boolean): Engine["describe"] => (schema, name, inputs) => {
  const refuse = (path: string, part: keyof typeof parts): never => {
    return lacks(name, path === "" ? "the schema" : `"${path}"`, parts[part])
  }
  const read = (one: End, base: Omit<Leaf, "secret">, path: string, literals?: ReadonlyArray<AST.LiteralValue>): Node => {
    const { ast, codec, date, format, secret } = one
    if (literals === undefined && Predicate.isTagged(ast, "Objects") && ast.indexSignatures.length === 0 && !secret) {
      const fields = ast.propertySignatures.map(({ name, type }) => {
        const key = String(name)
        return [key, describe(type, child(path, key))] as const
      })
      return { ...base, type: "struct", objects: ast, fields: Object.fromEntries(fields) }
    }
    const leaf: Leaf = { ...base, secret: secret ? { wrapped: false, label: undefined } : undefined }
    if (date) return refuse(path, "date")
    if (Predicate.isTagged(ast, "String")) {
      // Nothing in the type of the field says it, so only `make` can.
      if (format === "email" && inputs !== undefined && !Object.hasOwn(inputs, "email")) return refuse(path, "email")
      const length = lengthsOf(ast)
      const required = base.required && (refusesEmpty(codec, "") ?? (length.minLength ?? 0) > 0)
      return { ...leaf, type: "string", required, ...length, ...defined({ format }) }
    }
    if (Predicate.isTagged(ast, "Boolean")) return { ...leaf, type: "boolean" }
    // A message about a number shows what people typed, which a secret must not.
    for (const { read } of secret ? [] : known) {
      const found = read(ast, leaf, literals)
      if (found !== undefined) return found
    }
    if (literals !== undefined) return refuse(path, "choice")
    return refuse(path, secret ? "other" : Predicate.isTagged(ast, "Number") ? "number" : Predicate.isTagged(ast, "Arrays") ? "list" : "other")
  }
  const describe = (declared: AST.AST, path: string): Node => {
    const ends = endsOf(declared)
    const members = ends.filter((end) => !isNullish(end))
    const [first] = members
    if (first === undefined) return refuse(path, "other")
    const nullable = ends.some(({ ast }) => Predicate.isTagged(ast, "Undefined"))
      ? "undefined"
      : members.length < ends.length ? "null" : false
    const optionalKey = encodedEnd(declared).context?.isOptional === true
    const base = {
      ast: declared,
      optionalKey,
      nullable,
      required: !optionalKey && nullable === false,
      title: members.every(({ title }) => title === first.title) ? first.title : undefined
    } as const
    const literals = members.flatMap(({ ast }) => Predicate.isTagged(ast, "Literal") ? [ast.literal] : [])
    if (literals.length < members.length && members.length > 1) return refuse(path, "other")
    const node = read(first, base, path, literals.length === members.length ? literals : undefined)
    return !isWorded && node.type !== "struct" && isWordless(declared, node) ? refuse(path, "texts") : node
  }
  return describe(schema.ast, "")
}

/** Writes a value, or takes its key out, and makes the structs around it. */
const put = (held: unknown, [key, ...rest]: ReadonlyArray<string>, value: unknown): unknown => {
  if (key === undefined) return value
  const fields = Predicate.isObject(held) ? held : {}
  const next = put(get(fields, key), rest, value)
  return next === absent
    ? Object.fromEntries(Object.entries(fields).filter(([name]) => name !== key))
    : { ...fields, [key]: next }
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
  const next = put(draft, segments(path), value)
  // A struct the write brought into being gets its other fields too.
  const made = around(path).slice(0, -1).find((outer) => !Predicate.isObject(get(draft, outer)))
  return {
    ...state,
    draft: made === undefined ? next : put(next, segments(made), fill(lookup(root, made), get(next, made))),
    edited: [...state.edited.filter((name) => !contains(path, name)), path]
  }
}

const decodeOptions: AST.ParseOptions = { errors: "all", reportInput: true }

/** Where the words of the errors come from. */
export interface Words {
  readonly collect: (root: Node) => (issue: SchemaIssue.Issue) => ReadonlyArray<ValidationIssue>
  readonly format: Engine["format"]
}

/** Stops a form that needs a part it doesn't name. */
export const lacks = (name: string, where: string, part: string): never => {
  throw new Error(`OmegaForm ${name}: ${where} needs a part this form doesn't name: ${part}`)
}

/** Only the words of the schema. An error without any stops the form, because nobody would learn what is wrong. */
const schemaWords = (name: string): Words => {
  const collect = (issue: SchemaIssue.Issue, path: string, outer?: string): ReadonlyArray<ValidationIssue> => {
    const message = outer ?? wordsOf(issue)
    if (Predicate.isTagged(issue, "Pointer")) {
      return collect(issue.issue, issue.path.map(String).reduce(child, path), message)
    }
    if (Predicate.isTagged(issue, "Composite")) return issue.issues.flatMap((inner) => collect(inner, path, message))
    if (Predicate.isTagged(issue, "Encoding") || Predicate.isTagged(issue, "Filter")) {
      return collect(issue.issue, path, message)
    }
    return [{ path, message: message ?? lacks(name, `an error of ${path === "" ? "the schema" : `"${path}"`}`, parts.texts) }]
  }
  return {
    collect: () => (issue) => collect(issue, ""),
    // What it collects has a message.
    format: (issue) => ({ path: issue.path, message: "message" in issue ? issue.message : "" })
  }
}

const saysItself = (check: AST.Check<never>): boolean =>
  Predicate.isString(check.annotations?.["message"])
  || (Predicate.isTagged(check, "FilterGroup") && check.checks.every(saysItself))

/** Whether the schema has words for every check of a field, on each side of its encoding. */
const hasWords = (ast: AST.AST): boolean =>
  (ast.checks ?? []).every(saysItself)
  && (ast.encoding ?? []).every(({ to }) => hasWords(to))
  && (!Predicate.isTagged(ast, "Union") || ast.types.every(hasWords))

/** A field can also be left without a value, and a number can be typed wrong. */
const isWordless = (declared: AST.AST, node: Node): boolean =>
  !hasWords(declared)
  || (node.type === "select" && node.required && annotation("messageMissingKey")(declared) === undefined)
  || (node.type === "number"
    && (annotation("message")(declared) === undefined
      || (node.required && annotation("messageMissingKey")(declared) === undefined)))

/** Reads text, booleans and structs of them, and what `known` adds. Anything else is refused by name in `make`. */
export const smallEngine = (name: string, known: ReadonlyArray<Knows>, words?: Words): Engine => {
  const given = words ?? schemaWords(name)
  return {
  lookup,
  at: (_state, path) => path,
  describe: describeWith(known, words !== undefined),
  init,
  change,
  reset: ({ baseline }) => startFrom(baseline),
  decoder: (schema, root) => {
    const collect = given.collect(root)
    const decode = Schema.decodeUnknownResult(schema)
    const check = (draft: unknown) => Result.mapError(decode(draft, decodeOptions), ({ issue }) => collect(issue))
    return { check, take: check, forget: () => {} }
  },
  values: (draft) => draft,
  format: given.format
  }
}
