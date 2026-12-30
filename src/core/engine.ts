import type { Schema } from "effect"
import { withoutPending } from "./draft.ts"
import type { FieldError, ValidationIssue } from "./messages.ts"
import { describe, lookup, type Node } from "./meta.ts"
import { contains } from "./path.ts"
import type { Validate } from "./session.ts"
import { change, type FormState, init, reset } from "./state.ts"
import type { Trans } from "./trans.ts"
import { formatIssue, issuesFor } from "./validate.ts"

/** How a small form reads its schema and edits its draft. */
export interface Engine {
  /** The small one throws for a schema it can't read. `name` is the form's, for the message. */
  readonly describe: (schema: Schema.Top, name: string, inputs?: Readonly<Record<string, unknown>>) => Node
  readonly init: (root: Node, initial?: unknown) => FormState
  readonly change: (root: Node, state: FormState, path: string, value: unknown) => FormState
  readonly reset: (state: FormState) => FormState
  readonly issuesFor: <T, E>(schema: Schema.Codec<T, E>, root: Node) => Validate<T, ValidationIssue>
  readonly format: (issue: ValidationIssue, trans?: Trans, asRows?: boolean) => FieldError
  /** The draft as people read it. */
  readonly values: (draft: unknown) => unknown
  readonly onControls?: typeof onControls
}

/** A field that draws a whole list shows what is wrong with its items too. */
export const onControls = (
  root: Node,
  draft: unknown,
  fields: ReadonlyArray<{ readonly path: string }>,
  found: ReadonlyArray<FieldError>
): ReadonlyArray<FieldError> => {
  if (found.length === 0) return found
  const lists = fields.filter(({ path }) => lookup(root, path, draft)?.type === "array")
  return found.map(({ message, path }) => ({
    message,
    path: lists.find((list) => contains(list.path, path))?.path ?? path
  }))
}

/** The one of `make`: every schema, with lists, unions, dates and secrets. */
export const fullEngine: Engine = {
  describe,
  init,
  change,
  reset,
  issuesFor,
  format: formatIssue,
  values: withoutPending,
  onControls
}
