import { Predicate, Redacted, Result, Schema, type SchemaAST as AST, type SchemaIssue } from "effect"
import { isDeclared } from "./meta.ts"
import type { WrittenText } from "./messages.ts"
import { child, contains, get, isIndex, remove, segments, set } from "./path.ts"

/**
 * Reads a schema of texts, booleans, numbers, choices, lists, structs and unions with a `_tag` straight from its AST.
 * What it leaves to others: defaults, dates.
 */

/** What is wrong at a path. It has no words of its own: whoever shows it brings them. */
export type Issue = { readonly path: string } & ({ readonly issue: SchemaIssue.Issue } | WrittenText)

/** What the schema takes from a draft, once every step of a transformation is followed back. */
export const encodedSide = (ast: AST.AST): AST.AST => ast.encoding?.at(-1)?.to ?? ast

const tagOf = (ast: AST.AST): AST.LiteralValue | undefined => {
  if (!Predicate.isTagged(ast, "Objects")) return undefined
  const tag = ast.propertySignatures.find(({ name }) => name === "_tag")
  const end = tag && encodedSide(tag.type)
  return end !== undefined && Predicate.isTagged(end, "Literal") ? end.literal : undefined
}

/** The branch of a union that `value` is on: by its `_tag`, or the only one that takes such a value. */
const branchFor = (ast: AST.AST, value: unknown): AST.AST => {
  const end = encodedSide(ast)
  if (!Predicate.isTagged(end, "Union") || !Predicate.isObjectOrArray(value)) return end
  const kind = Array.isArray(value) ? "Arrays" : "Objects"
  const tag = get(value, "_tag")
  const fits = (type: AST.AST) => Predicate.isTagged(type, kind) && tagOf(type) === tag
  return end.types.map((type) => branchFor(type, value)).find(fits) ?? end
}

const absent: unique symbol = Symbol("absent")

const emptyByTag: Partial<Record<AST.AST["_tag"], unknown>> = {
  String: "",
  Boolean: false,
  Arrays: [],
  Null: null,
  Undefined: undefined
}

const freshIn = (ast: AST.AST): unknown => {
  const end = encodedSide(ast)
  if (end.context?.isOptional === true) return absent
  if (Predicate.isTagged(end, "Objects")) return fill(end, {})
  if (Predicate.isTagged(end, "Union")) {
    const empty = end.types.find((type) => Predicate.isTagged(type, "Undefined"))
      ?? end.types.find((type) => Predicate.isTagged(type, "Null"))
    return empty === undefined ? absent : emptyByTag[empty._tag]
  }
  return end._tag in emptyByTag ? emptyByTag[end._tag] : absent
}

/** `given` with every missing key given its empty value, at any depth. */
export const fill = (ast: AST.AST, given: unknown): unknown => {
  const end = branchFor(ast, given)
  if (Array.isArray(given) && Predicate.isTagged(end, "Arrays")) {
    return given.map((row: unknown, index) => {
      const item = end.elements[index] ?? end.rest[0]
      return item === undefined ? row : fill(item, row)
    })
  }
  if (!Predicate.isTagged(end, "Objects") || !Predicate.isObject(given)) return given
  const missing = end.propertySignatures.flatMap(({ name, type }) => {
    const value = Object.hasOwn(given, name) ? fill(type, get(given, String(name))) : freshIn(type)
    return value === absent ? [] : [[name, value] as const]
  })
  return { ...given, ...Object.fromEntries(missing) }
}

/** The part of the schema at `path`, on the branches that `draft` is on. */
const lookupIn = (ast: AST.AST | undefined, draft: unknown, path: string): AST.AST | undefined => {
  const [key, ...rest] = segments(path)
  if (ast === undefined || key === undefined) return ast
  const end = branchFor(ast, draft)
  const inner = Predicate.isTagged(end, "Objects")
    ? end.propertySignatures.find(({ name }) => name === key)?.type
    : Predicate.isTagged(end, "Arrays") && isIndex(key) ? end.elements[Number(key)] ?? end.rest[0] : undefined
  return lookupIn(inner, get(draft, key), rest.join("."))
}

/** The empty value of a new row in the list at `path`. */
export const newRow = (ast: AST.AST, draft: unknown, path: string): unknown => {
  const item = lookupIn(ast, draft, path)
  const row = item && freshIn(item)
  return row === absent ? undefined : row
}

const takesText = (ast: AST.AST | undefined): boolean => {
  const end = ast && encodedSide(ast)
  if (end === undefined) return false
  return Predicate.isTagged(end, "String") || (Predicate.isTagged(end, "Union") && end.types.some(takesText))
}

/** Another branch starts empty, except for the text people wrote in a field both branches have. */
const switched = (ast: AST.AST | undefined, before: unknown, tag: unknown): unknown => {
  const next = ast === undefined ? undefined : fill(ast, { _tag: tag })
  if (!Predicate.isObject(next)) return { _tag: tag }
  return Object.fromEntries(
    Object.entries(next).map(([name, value]) => {
      const written = get(before, name)
      return [name, Predicate.isString(written) && takesText(lookupIn(ast, next, name)) ? written : value]
    })
  )
}

/** Writes a value at `path`. `""`, `null` and `undefined` empty the field, as the schema can say it. */
export const writeIn = (ast: AST.AST, draft: unknown, path: string, value: unknown): unknown => {
  const keys = segments(path)
  if (value !== "" && value !== null && value !== undefined) {
    if (keys.at(-1) !== "_tag" || get(draft, path) === value) return set(draft, path, value)
    const around = keys.slice(0, -1).join(".")
    const next = switched(lookupIn(ast, draft, around), get(draft, around), value)
    return around === "" ? next : set(draft, around, next)
  }
  const field = lookupIn(ast, draft, path)
  const empty = field === undefined ? absent : freshIn(field)
  return empty === absent ? remove(draft, path) : set(draft, path, empty)
}

const collect = (issue: SchemaIssue.Issue, path: string): ReadonlyArray<Issue> => {
  if (Predicate.isTagged(issue, "Pointer")) {
    return collect(issue.issue, issue.path.reduce<string>((around, key) => child(around, String(key)), path))
  }
  if (Predicate.isTagged(issue, "Composite")) return issue.issues.flatMap((inner) => collect(inner, path))
  const within = "issue" in issue ? [issue.issue] : Predicate.isTagged(issue, "AnyOf") ? issue.issues : []
  const inside = within.flatMap((inner) => collect(inner, path))
  // Only one branch takes such a value, so what it says is what is wrong.
  if (Predicate.isTagged(issue, "AnyOf") && within.length === 1) return inside
  // A check of the whole form may point at one field.
  return inside.some((one) => one.path !== path) ? inside : [{ path, issue }]
}

const decodeOptions = { errors: "all", reportInput: true } as const

export const checkWith = <T, E>(schema: Schema.Codec<T, E>) => {
  const decode = Schema.decodeUnknownResult(schema)
  return (draft: unknown): Result.Result<T, ReadonlyArray<Issue>> =>
    Result.mapError(decode(draft, decodeOptions), ({ issue }) => collect(issue, ""))
}

const isSecret = (ast: AST.AST) => isDeclared(ast, "effect/schema/Redacted")

/** Each schema that may read a value: a union has several. */
const readers = (ast: AST.AST): ReadonlyArray<AST.AST> => {
  if (isSecret(ast)) return [ast]
  const end = encodedSide(ast)
  if (Predicate.isTagged(end, "Suspend")) return readers(end.thunk())
  return Predicate.isTagged(end, "Union") ? end.types.flatMap(readers) : [end]
}

const readersAt = (ast: AST.AST, key: string): ReadonlyArray<AST.AST> => {
  if (Predicate.isTagged(ast, "Arrays")) return [ast.elements[Number(key)] ?? ast.rest].flat()
  if (!Predicate.isTagged(ast, "Objects")) return []
  const named = ast.propertySignatures.filter(({ name }) => name === key)
  return (named.length === 0 ? ast.indexSignatures : named).map(({ type }) => type)
}

/** The path of the first secret in `draft` that has a value. */
export const secretIn = (schemas: ReadonlyArray<AST.AST>, draft: unknown, path = ""): string | undefined => {
  if (draft === undefined || draft === null || draft === "") return undefined
  const known = schemas.flatMap(readers)
  if (Redacted.isRedacted(draft) || known.some(isSecret)) return path
  if (!Predicate.isObjectOrArray(draft)) return undefined
  return Object.entries(draft)
    .map(([key, value]) => secretIn(known.flatMap((ast) => readersAt(ast, key)), value, child(path, key)))
    .find((found) => found !== undefined)
}

/** The errors of a field are also those inside it, such as in a list drawn by one control. */
export const issuesAt = (issues: ReadonlyArray<Issue>, path: string): ReadonlyArray<Issue> =>
  issues.filter((one) => contains(path, one.path))
