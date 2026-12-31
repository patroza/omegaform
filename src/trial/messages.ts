/** What a form says about what is wrong: the key and params of each issue, and the texts for them. */
import { Predicate, SchemaAST as AST, type SchemaIssue } from "effect"
import type { ValidationIssue } from "../core/check.ts"
import { textOf } from "../core/messages.ts"
import { get } from "../core/path.ts"
import { isErrorKey, type Params, type ValidationKey } from "../core/trans.ts"
import type { Messages } from "../Messages.ts"
import type { Found } from "./check.ts"
import { fromSpec, type Spec } from "./form.ts"
import { problemOf } from "./pending.ts"
import { type Kind, kindAt, noteOf, tagsOf } from "./read.ts"

export { english, make, orElse } from "../Messages.ts"

type Said = { readonly key: ValidationKey; readonly params?: Params } | { readonly message: string }

const say = (key: ValidationKey, params?: Params): Said => params === undefined ? { key } : { key, params }

const annotationsOf = (issue: SchemaIssue.Issue): unknown => {
  if (Predicate.isTagged(issue, "Filter")) return issue.filter.annotations
  if ("annotations" in issue) return issue.annotations
  // The others only lead to the issue inside.
  return "ast" in issue && (!("issues" in issue) || Predicate.isTagged(issue, "AnyOf")) && !("issue" in issue)
    ? issue.ast.annotations
    : undefined
}

/** A message the schema writes, the outermost first. The text a filter returns has its `key` on the filter. */
const written = (issues: ReadonlyArray<SchemaIssue.Issue>) => {
  for (const [index, issue] of issues.entries()) {
    const own = annotationsOf(issue)
    const message = get(own, issue._tag === "MissingKey" || issue._tag === "UnexpectedKey" ? `message${issue._tag}` : "message")
    if (!Predicate.isString(message)) continue
    const from = issue._tag === "InvalidValue" && get(own, "key") === undefined ? annotationsOf(issues.slice(0, index).findLast(Predicate.isTagged("Filter")) ?? issue) : own
    const [key, params] = [get(from, "key"), get(from, "params")]
    if (!Predicate.isString(key) || !isErrorKey(key)) return { message }
    return Predicate.isReadonlyObject(params) ? { message, key, params } : { message, key }
  }
  return undefined
}

const shown = (value: unknown) => Predicate.isString(value) || Predicate.isNumber(value) ? value : String(value)

/** What a failed check of Effect's says. */
const checkText = ({ filter, input }: SchemaIssue.Filter): Said | undefined => {
  const meta = get(filter.annotations, "representation")
  const of = (name: string) => get(meta, `payload.${name}`)
  const [, name = "", date] = /is(.*?)(Date)?$/.exec(String(get(meta, "id"))) ?? []
  if (name === "Int") return say("validation.integer.expected", { actualValue: shown(input) })
  const isBetween = name === "Between"
  const least = of("minimum") ?? of("minLength") ?? of("exclusiveMinimum")
  const most = of("maximum") ?? of("maxLength") ?? of("exclusiveMaximum")
  const isAbove = isBetween ? of("exclusiveMinimum") === true : of("minimum") === undefined
  const isBelow = isBetween ? of("exclusiveMaximum") === true : of("maximum") === undefined
  const isLength = name.endsWith("Length")
  const value = Number(isLength ? get(input, "length") ?? (input as { readonly length?: number }).length : input)
  const bound = Number(date === undefined ? least : Date.parse(String(least)))
  const isLow = least !== undefined && (most === undefined || (isAbove && !isLength ? value <= bound : value < bound))
  if (least === undefined && most === undefined) return undefined
  if (isLength) {
    if (isLow) return least === 1 ? say("validation.empty") : say("validation.string.minLength", { minLength: least })
    return say("validation.string.maxLength", { maxLength: most })
  }
  if (date !== undefined) {
    const [day = "", time] = String(isLow ? least : most).split("T")
    // People type a day, which is its midnight in UTC.
    const isMidnight = time === "00:00:00.000Z"
    return isLow
      ? say("validation.date.min", { minimum: day, isExclusive: isAbove || !isMidnight })
      : say("validation.date.max", { maximum: day, isExclusive: isBelow && isMidnight })
  }
  return isLow
    ? say(least === 0 ? "validation.number.positive" : "validation.number.min", { minimum: least, isExclusive: isAbove })
    : say("validation.number.max", { maximum: most, isExclusive: isBelow })
}

const optionsOf = (ast: AST.AST | undefined): string | undefined =>
  ast !== undefined && AST.isUnion(ast) && ast.types.every(AST.isLiteral)
    ? ast.types.map(({ literal }) => literal).join(", ")
    : undefined

const typeText = (ast: AST.AST, input: unknown): Said => {
  if (input === undefined || AST.isString(ast)) return say("validation.empty")
  if (AST.isBoolean(ast)) return say("validation.not_a_valid", { type: "boolean" })
  if (AST.isNumber(ast)) return say("validation.number.expected", { actualValue: shown(input) })
  const message = AST.isArrays(ast) ? optionsOf(ast.rest[0]) : undefined
  return say("validation.not_a_valid", message === undefined ? undefined : { type: "multiple", message })
}

const unionText = (ast: AST.AST, input: unknown, held: unknown, kind: Kind | undefined): Said => {
  const tags = kind?.isUnion === true && kind.leaves.length === 0 ? [...new Set(kind.structs.flatMap(tagsOf))] : []
  if (tags.length > 0 && held === undefined) return say("validation.empty")
  const message = tags.length > 0 ? tags.join(", ") : optionsOf(ast)
  if (message !== undefined) return say("validation.not_a_valid", { type: "select", message })
  const isNumber = kind?.leaves.some((leaf) => leaf.some(AST.isNumber)) === true
  return isNumber ? say("validation.number.expected", { actualValue: shown(input) }) : say("validation.not_a_valid")
}

/** An issue as `Draft.check` gives it: what is wrong at a path, in no language. */
export const issueOf = ({ issues, path }: Found, ast: AST.AST, draft: unknown): ValidationIssue => {
  const held = get(draft, path)
  const last = issues.at(-1)
  const filter = issues.find((issue) => issue._tag === "Filter")
  const said = (): Said => {
    if (last === undefined || last._tag === "MissingKey") return say("validation.empty")
    if (last._tag === "InvalidType") return typeText(last.ast, last.input)
    if (last._tag === "AnyOf") return unionText(last.ast, last.input, held, kindAt(ast, path.replace(/\.?_tag$/, ""), draft))
    const isEmail = noteOf(kindAt(ast, path, draft)?.leaves[0] ?? [], "format") === "email"
    return say(last._tag === "InvalidValue" && isEmail ? "validation.email.invalid" : "validation.not_a_valid")
  }
  return { path, ...problemOf(held) ?? written(issues) ?? (filter && checkText(filter)) ?? said() }
}

/** Gives a form its texts. */
export const withMessages = <F extends { readonly form: Spec }>({ form }: F, messages: Messages): F => {
  const trans = messages["~OmegaForm/Messages"]
  // SAFETY: only what the form says changes.
  return fromSpec({
    ...form,
    say: (found, { draft }, { ast }) => found.message ?? textOf(issueOf(found, ast, draft), trans),
    // SAFETY: the keys come from the inputs, and a key without a text gives `undefined`.
    texts: (key, params) => trans(key as "form.optional", params as never)
  }) as never
}
