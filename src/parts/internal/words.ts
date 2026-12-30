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
  return "issue" in issue ? ownWords(issue.issue) : undefined
}

/** What an issue says, as a key and its values: a translation starts here. */
export const keyOf = (issue: SchemaIssue.Issue): Said => {
  if (Predicate.isTagged(issue, "Encoding")) return keyOf(issue.issue)
  if (Predicate.isTagged(issue, "MissingKey")) return ["validation.empty", {}]
  if (Predicate.isTagged(issue, "InvalidType")) {
    return [Predicate.isTagged(issue.ast, "String") ? "validation.empty" : "validation.not_a_valid", {}]
  }
  if (!Predicate.isTagged(issue, "Filter")) return ["validation.not_a_valid", {}]
  const { id, payload } = filterMeta(issue.filter)
  const input = Predicate.isString(issue.input) ? issue.input.length : 0
  const isTooShort = id === "effect/schema/isBetweenLength" && input < Number(payload["minimum"])
  if (id === "effect/schema/isMinLength" || isTooShort) {
    const minLength = Number(payload["minLength"] ?? payload["minimum"])
    return minLength === 1 ? ["validation.empty", {}] : ["validation.string.minLength", { minLength }]
  }
  if (id === "effect/schema/isMaxLength" || id === "effect/schema/isBetweenLength") {
    return ["validation.string.maxLength", { maxLength: Number(payload["maxLength"] ?? payload["maximum"]) }]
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
  const own = ownWords(issue)
  if (own !== undefined) return own
  const [key, params] = keyOf(issue)
  return texts[key]?.(params) ?? "Enter a valid value"
}
