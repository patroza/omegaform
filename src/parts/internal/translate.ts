import { resolveTrans, type TransInput } from "../../core/trans.ts"
import { english, keyOf, type Words } from "./words.ts"

/** Another language over `base`, by the keys of the library: a key without a text stays as `base` says it. */
export const translated = (input: TransInput, base: Words = english): Words => {
  const trans = resolveTrans(input)
  return (one) =>
    ("issue" in one ? trans?.(...keyOf(one.issue)) : one.key && trans?.(one.key, one.params)) ?? base(one)
}
