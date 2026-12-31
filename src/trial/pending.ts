/** What people typed that isn't a value yet, such as `1,`. The schema refuses it, and it knows what to say. */
import { Predicate } from "effect"
import type { Params, ValidationKey } from "../core/trans.ts"

export interface Pending {
  readonly _tag: "Pending"
  readonly text: string
  readonly problem: { readonly key: ValidationKey; readonly params?: Params }
}

export const isPending = (value: unknown): value is Pending => Predicate.isTagged(value, "Pending") && "problem" in value

export const problemOf = (value: unknown) => isPending(value) ? value.problem : undefined
