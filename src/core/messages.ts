import { Predicate, type SchemaIssue } from "effect"
import { filterMeta } from "./meta.ts"
import { type ErrorKey, isErrorKey, type Params, type Trans, type ValidationKey } from "./trans.ts"

/** A message about one path of the draft. The empty path is a general error, about no field in particular. */
export interface FieldError {
  readonly path: string
  readonly message: string
}

/** A language-independent validation issue, formatted on read so locale changes never stale errors or caches. */
export type ValidationIssue =
  | {
    readonly path: string
    readonly key: ValidationKey
    readonly params?: Params
    /** What to say instead when the list is drawn as rows: the schema can't tell rows from checkboxes. */
    readonly rows?: RowsText
  }
  | ({ readonly path: string } & WrittenText)

/** A message the schema writes itself. With a `key`, a translation takes its place. */
export interface WrittenText {
  readonly message: string
  readonly key?: ErrorKey
  readonly params?: Params
}

export interface RowsText {
  readonly key: "validation.rows.minLength" | "validation.rows.maxLength"
  readonly params: Params
}

export interface KeyedText {
  readonly key: ValidationKey
  readonly params?: Params
  readonly rows?: RowsText
}

export type IssueText = KeyedText | WrittenText

export const say = (key: ValidationKey, params?: Params): KeyedText => params === undefined ? { key } : { key, params }

/** What the messages say in English, by topic: a form that needs one topic doesn't load the others. */
export type English = { readonly [K in ValidationKey]?: (params: Params) => string }

export const englishText = {
  "validation.empty": () => "Enter a value",
  "validation.not_a_valid": ({ type, message }) => {
    if ((type === "select" || type === "multiple") && Predicate.isString(message)) return `Choose from ${message}`
    if (type === "boolean") return "Choose yes or no"
    return Predicate.isString(type)
      ? `Enter a valid ${type}${Predicate.isString(message) ? `: ${message}` : ""}`
      : "Enter a valid value"
  },
  "validation.string.minLength": ({ minLength }) => `Enter at least ${String(minLength)} characters`,
  "validation.string.maxLength": ({ maxLength }) => `Enter ${String(maxLength)} characters or fewer`,
  "validation.email.invalid": () => "Enter an email address like name@example.com"
} satisfies English

export const englishNumber = {
  "validation.number.expected": () => "Enter a number",
  "validation.integer.expected": () => "Enter a whole number",
  "validation.number.min": ({ minimum, isExclusive }) =>
    isExclusive === true ? `Enter a number greater than ${String(minimum)}` : `Enter ${String(minimum)} or more`,
  "validation.number.max": ({ maximum, isExclusive }) =>
    isExclusive === true ? `Enter a number less than ${String(maximum)}` : `Enter ${String(maximum)} or less`,
  "validation.number.positive": ({ isExclusive }) =>
    isExclusive === true ? "Enter a number greater than 0" : "Enter 0 or more"
} satisfies English

export const formatWith = (english: English) => (issue: ValidationIssue, trans?: Trans, asRows = false): FieldError => {
  if ("message" in issue) {
    const { key, message, params, path } = issue
    return { path, message: (key === undefined ? undefined : trans?.(key, params)) ?? message }
  }
  const { key, params } = asRows && issue.rows !== undefined ? issue.rows : issue
  return { path: issue.path, message: trans?.(key, params) ?? english[key]?.(params ?? {}) ?? "" }
}

export type Translation = Omit<WrittenText, "message">

/** The `key` and `params` a schema annotates a message with. */
export const translationIn = ({ key, params }: Readonly<Record<string, unknown>> = {}): Translation => {
  if (!Predicate.isString(key) || !isErrorKey(key)) return {}
  return Predicate.isReadonlyObject(params) ? { key, params } : { key }
}

const annotationsOf = (issue: SchemaIssue.Issue): Readonly<Record<string, unknown>> | undefined => {
  if (Predicate.isTagged(issue, "Filter")) return issue.filter.annotations
  // These only lead to the issue inside.
  if (
    Predicate.isTagged(issue, "Pointer") || Predicate.isTagged(issue, "Composite") || Predicate.isTagged(issue, "Encoding")
  ) return undefined
  return "annotations" in issue ? issue.annotations : issue.ast.annotations
}

const messageKey = (issue: SchemaIssue.Issue) => {
  if (Predicate.isTagged(issue, "MissingKey")) return "messageMissingKey"
  return Predicate.isTagged(issue, "UnexpectedKey") ? "messageUnexpectedKey" : "message"
}

/** The words the schema has for what failed. */
export const wordsOf = (issue: SchemaIssue.Issue): string | undefined => {
  const message = annotationsOf(issue)?.[messageKey(issue)]
  return Predicate.isString(message) ? message : undefined
}

/** A message the schema writes on the part that failed, the way Effect's own formatter finds it. */
export const written = (issue: SchemaIssue.Issue, translation: Translation): WrittenText | undefined => {
  const message = wordsOf(issue)
  if (message === undefined) return undefined
  const own = translationIn(annotationsOf(issue))
  // The text a filter returns is on the issue inside, and its `key` on the filter.
  return { message, ...(Predicate.isTagged(issue, "InvalidValue") && own.key === undefined ? translation : own) }
}

/** What a failed check says. `undefined` for a check of another topic, or one of the schema's own. */
export type CheckText = (issue: SchemaIssue.Filter) => IssueText | undefined

export const lengthText: CheckText = ({ filter, input }) => {
  const { id, payload } = filterMeta(filter)
  const least = (minLength: unknown) =>
    minLength === 1 ? say("validation.empty") : say("validation.string.minLength", { minLength })
  const most = (maxLength: unknown) => say("validation.string.maxLength", { maxLength })
  switch (id) {
    case "effect/schema/isMinLength":
      return least(payload["minLength"])
    case "effect/schema/isMaxLength":
      return most(payload["maxLength"])
    case "effect/schema/isBetweenLength":
      return (Predicate.isString(input) ? input.length : 0) < Number(payload["minimum"])
        ? least(payload["minimum"])
        : most(payload["maximum"])
    default:
      return undefined
  }
}

/** `shown` is how the value goes to a translation, without the text of a secret. */
export const numberText = ({ filter, input }: SchemaIssue.Filter, shown: string): IssueText | undefined => {
  const { id, payload } = filterMeta(filter)
  const min = (minimum: unknown, isExclusive: boolean) =>
    say(minimum === 0 ? "validation.number.positive" : "validation.number.min", { minimum, isExclusive })
  const max = (maximum: unknown, isExclusive: boolean) => say("validation.number.max", { maximum, isExclusive })
  switch (id) {
    case "effect/schema/isInt":
      return say("validation.integer.expected", { actualValue: shown })
    case "effect/schema/isGreaterThanOrEqualTo":
      return min(payload["minimum"], false)
    case "effect/schema/isGreaterThan":
      return min(payload["exclusiveMinimum"], true)
    case "effect/schema/isLessThanOrEqualTo":
      return max(payload["maximum"], false)
    case "effect/schema/isLessThan":
      return max(payload["exclusiveMaximum"], true)
    case "effect/schema/isBetween": {
      const below = payload["exclusiveMinimum"] === true
      const above = payload["exclusiveMaximum"] === true
      const minimum = Number(payload["minimum"])
      return Predicate.isNumber(input) && (below ? input <= minimum : input < minimum)
        ? min(payload["minimum"], below)
        : max(payload["maximum"], above)
    }
    default:
      return undefined
  }
}
