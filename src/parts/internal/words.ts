import { Predicate, type SchemaIssue } from "effect"
import { filterMeta } from "../../core/meta.ts"
import type { Params, ValidationKey } from "../../core/trans.ts"
import type { Issue } from "./core.ts"

/** Says what is wrong. An issue has no words of its own, so nothing shows one without this. */
export type Words = (issue: Issue) => string

type Said = readonly [key: ValidationKey, params: Params]

/** The words of the schema itself, on the check or on the type. */
const ownWords = (issue: SchemaIssue.Issue): string | undefined => {
  const annotations = Predicate.isTagged(issue, "Filter")
    ? issue.filter.annotations
    : "annotations" in issue ? issue.annotations : "ast" in issue ? issue.ast.annotations : undefined
  const found = annotations?.[Predicate.isTagged(issue, "MissingKey") ? "messageMissingKey" : "message"]
  if (Predicate.isString(found)) return found
  // What is wrong inside a transformed value, such as a secret, comes in a list.
  if (Predicate.isTagged(issue, "Composite")) return ownWords(issue.issues[0])
  return "issue" in issue ? ownWords(issue.issue) : undefined
}

/** What an issue says, as a key and its values: a translation starts here. */
export const keyOf = (issue: SchemaIssue.Issue): Said => {
  if (Predicate.isTagged(issue, "Encoding")) return keyOf(issue.issue)
  if (Predicate.isTagged(issue, "Composite")) return keyOf(issue.issues[0])
  const isEmpty = Predicate.isTagged(issue, "MissingKey")
    || (Predicate.isTagged(issue, "InvalidType") && Predicate.isTagged(issue.ast, "String"))
  if (isEmpty) return ["validation.empty", {}]
  if (Predicate.isTagged(issue, "Filter")) {
    const { id, payload } = filterMeta(issue.filter)
    const input = Predicate.isString(issue.input) ? issue.input.length : 0
    const isRange = id === "effect/schema/isBetweenLength"
    if (id === "effect/schema/isMinLength" || (isRange && input < Number(payload["minimum"]))) {
      const minLength = Number(payload["minLength"] ?? payload["minimum"])
      return minLength === 1 ? ["validation.empty", {}] : ["validation.string.minLength", { minLength }]
    }
    if (id === "effect/schema/isMaxLength" || isRange) {
      return ["validation.string.maxLength", { maxLength: Number(payload["maxLength"] ?? payload["maximum"]) }]
    }
  }
  return ["validation.not_a_valid", {}]
}

const texts: Partial<Record<ValidationKey, (params: Params) => string>> = {
  "validation.empty": () => "Enter a value",
  "validation.string.minLength": ({ minLength }) => `Enter at least ${String(minLength)} characters`,
  "validation.string.maxLength": ({ maxLength }) => `Enter ${String(maxLength)} characters or fewer`
}

/** The library's English. The schema's own words win. */
export const english: Words = (one) => {
  if ("message" in one) return one.message
  const { issue } = one
  const [key, params] = keyOf(issue)
  return ownWords(issue) ?? texts[key]?.(params) ?? "Enter a valid value"
}
