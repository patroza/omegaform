import { Predicate, Redacted, Result, Schema, type SchemaAST as AST, SchemaIssue } from "effect"
import { isDeclared } from "./meta.ts"
import type { WrittenText } from "./messages.ts"
import { child, contains, get, isIndex, remove, segments, set } from "./path.ts"

/**
 * Reads a schema of texts, booleans, numbers, choices, lists and structs straight from its AST. What it leaves to
 * others: defaults, unions with a `_tag`, dates.
 */

/** What is wrong at a path. It has no words of its own: whoever shows it brings them. */
export interface Issue {
  readonly path: string
  readonly issue: SchemaIssue.Issue | WrittenText
}

/** What the schema takes from a draft, once every step of a transformation is followed back. */
export const encodedSide = (ast: AST.AST): AST.AST => ast.encoding?.at(-1)?.to ?? ast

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
  const end = encodedSide(ast)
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

/** The part of the schema at `path`. */
export const lookupIn = (ast: AST.AST, path: string): AST.AST | undefined =>
  segments(path).reduce<AST.AST | undefined>((found, key) => {
    const end = found && encodedSide(found)
    if (end === undefined) return undefined
    if (Predicate.isTagged(end, "Objects")) return end.propertySignatures.find(({ name }) => name === key)?.type
    return Predicate.isTagged(end, "Arrays") && isIndex(key) ? end.elements[Number(key)] ?? end.rest[0] : undefined
  }, ast)

/** The empty value of a new row in the list at `path`. */
export const newRow = (ast: AST.AST, path: string): unknown => {
  const item = lookupIn(ast, path)
  const row = item && freshIn(item)
  return row === absent ? undefined : row
}

/** Writes a value at `path`. `""`, `null` and `undefined` empty the field, as the schema can say it. */
export const writeIn = (ast: AST.AST, draft: unknown, path: string, value: unknown): unknown => {
  if (value !== "" && value !== null && value !== undefined) return set(draft, path, value)
  const field = lookupIn(ast, path)
  const empty = field === undefined ? absent : freshIn(field)
  return empty === absent ? remove(draft, path) : set(draft, path, empty)
}

const collect = (issue: SchemaIssue.Issue, path: string): ReadonlyArray<Issue> => {
  if (Predicate.isTagged(issue, "Pointer")) {
    return collect(issue.issue, issue.path.reduce<string>((around, key) => child(around, String(key)), path))
  }
  if (Predicate.isTagged(issue, "Composite")) return issue.issues.flatMap((inner) => collect(inner, path))
  // A check of the whole form may point at one field.
  const inside = "issue" in issue ? collect(issue.issue, path) : []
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
