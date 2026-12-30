/**
 * The texts of a form's errors. An issue has no words of its own, so a form shows none until `Form.withMessages` gives
 * it some.
 */
import { dual } from "effect/Function"
import type { TransInput } from "../core/trans.ts"
import type { Issue } from "./internal/core.ts"
import { translated } from "./internal/translate.ts"
import * as words from "./internal/words.ts"

/** Says what is wrong: a formatter, as `SchemaIssue.Formatter` is one. */
export type Messages = (issue: Issue) => string

/**
 * The library's English. A `message` the schema declares wins.
 *
 * @category instances
 */
export const english: Messages = words.english

/**
 * Another language over `self`, by the keys of the library. A key without a text stays as `self` says it.
 *
 * @category combinators
 */
export const translate: {
  (trans: TransInput): (self: Messages) => Messages
  (self: Messages, trans: TransInput): Messages
} = dual(2, (self: Messages, trans: TransInput): Messages => translated(trans, self))
