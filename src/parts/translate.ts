import { resolveTrans, type TransInput } from "../core/trans.ts"
import { english, keyOf, type Words } from "./words.ts"

/** Another language over `base`, by the keys of the library: a key without a text stays as `base` says it. */
export const translated = (input: TransInput, base: Words = english): Words => {
  const trans = resolveTrans(input)
  return (one) => {
    const { issue } = one
    if ("_tag" in issue) return trans?.(...keyOf(issue)) ?? base(one)
    return (issue.key === undefined ? undefined : trans?.(issue.key, issue.params)) ?? base(one)
  }
}
