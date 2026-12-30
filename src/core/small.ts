import { Equal, Predicate, Result, Schema, SchemaAST as AST, type SchemaIssue } from "effect"
import { declaredDefault } from "./draft.ts"
import type { Engine } from "./engine.ts"
import {
  annotation,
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

/** The part that reads what the small form can't, for the error of `make`. */
const partFor = ({ ast, date }: End, isChoice: boolean): string => {
  if (isChoice) return "`choice`, as in `radio: OmegaForm.part.radio`"
  if (date) return "`date: OmegaForm.part.date`"
  if (AST.isNumber(ast)) return "`number: OmegaForm.part.number`"
  return AST.isArrays(ast) ? "`rows: OmegaForm.part.rows`" : "`shapes: OmegaForm.part.shapes`"
}

export const describeWith = (known: ReadonlyArray<Knows>) => (schema: Schema.Top, name: string): Node => {
  const describe = (declared: AST.AST, path: string): Node => {
    const ends = endsOf(declared)
    const members = ends.filter(({ ast }) => !AST.isNull(ast) && !AST.isUndefined(ast))
    const [first] = members
    const optionalKey = AST.isOptional(encodedEnd(declared))
    const nullable = ends.some(({ ast }) => AST.isUndefined(ast))
      ? "undefined"
      : members.length < ends.length ? "null" : false
    const base = {
      ast: declared,
      optionalKey,
      nullable,
      required: !optionalKey && nullable === false,
      title: members.every(({ title }) => title === first?.title) ? first?.title : undefined
    } as const
    const literals = members.flatMap(({ ast }) => AST.isLiteral(ast) ? [ast.literal] : [])
    const isChoice = first !== undefined && literals.length === members.length
    if (first !== undefined && (isChoice || members.length === 1)) {
      const { ast, codec, date, format, secret } = first
      if (AST.isObjects(ast) && ast.indexSignatures.length === 0 && !secret) {
        return {
          ...base,
          type: "struct",
          objects: ast,
          fields: Object.fromEntries(
            ast.propertySignatures.map((field) => [String(field.name), describe(field.type, child(path, String(field.name)))])
          )
        }
      }
      const leaf = { ...base, secret: secret ? { wrapped: false, label: undefined } : undefined }
      if (AST.isString(ast) && !date) {
        const length = lengthsOf(ast)
        return {
          ...leaf,
          type: "string",
          required: base.required && (refusesEmpty(codec, "") ?? (length.minLength ?? 0) > 0),
          ...length,
          ...(format === undefined ? undefined : { format })
        }
      }
      if (AST.isBoolean(ast)) return { ...leaf, type: "boolean" }
      if (!secret && !date) {
        for (const { read } of known) {
          const found = read(ast, leaf, isChoice ? literals : undefined)
          if (found !== undefined) return found
        }
      }
    }
    throw new Error(
      `OmegaForm ${name}: ${path === "" ? "the schema" : `"${path}"`} needs a part this form doesn't name: ${
        first === undefined || (members.length > 1 && !isChoice)
          ? "`shapes: OmegaForm.part.shapes`"
          : partFor(first, isChoice)
      }`
    )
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
  const leafText = (issue: SchemaIssue.Issue, path: string): IssueText => {
    if (issue._tag === "MissingKey") return say("validation.empty")
    if (issue._tag === "InvalidType") {
      const { ast, input } = issue
      if (input === undefined || AST.isString(ast)) return say("validation.empty")
      if (AST.isBoolean(ast)) return say("validation.not_a_valid", { type: "boolean" })
      if (AST.isNumber(ast)) return expected(input)
    }
    const node = lookup(root, path)
    return issue._tag === "InvalidValue" && node?.type === "string" && node.format === "email"
      ? say("validation.email.invalid")
      : say("validation.not_a_valid")
  }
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
    switch (issue._tag) {
      case "Pointer":
        return collect(issue.issue, issue.path.map(String).reduce(child, path), text, translation)
      case "Encoding":
        return collect(issue.issue, path, text, {})
      case "Composite":
        return issue.issues.flatMap((inner) => collect(inner, path, text, translation))
      case "Filter":
        return collect(issue.issue, path, text ?? checked(issue), translationIn(issue.filter.annotations))
      case "AnyOf": {
        if (text !== undefined) return [{ path, ...text }]
        const { types } = issue.ast
        if (types.every(AST.isLiteral)) {
          const message = types.map(({ literal }) => literal).join(", ")
          return [{ path, ...say("validation.not_a_valid", { type: "select", message }) }]
        }
        if (issue.issues.length > 0) return issue.issues.flatMap((inner) => collect(inner, path, undefined, translation))
        return [{
          path,
          ...(lookup(root, path)?.type === "number" ? expected(issue.input) : say("validation.not_a_valid"))
        }]
      }
      default:
        return [{ path, ...(text ?? leafText(issue, path)) }]
    }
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

