import type { Schema } from "effect"
import { withoutPending } from "./draft.ts"
import type { FieldError, ValidationIssue } from "./messages.ts"
import { describe, lookup, type Node } from "./meta.ts"
import { contains } from "./path.ts"
import { type Decoder, decoderFor, inControl, type Shows } from "./session.ts"
import { change, type FormState, indexPath, init, reset, rowNumbers } from "./state.ts"
import type { Trans } from "./trans.ts"
import { formatIssue, issuesFor } from "./validate.ts"

/** How a small form reads its schema and edits its draft. */
export interface Engine {
  readonly lookup: (root: Node, path: string, draft?: unknown) => Node | undefined
  /** A path with row keys as one with indexes. `undefined` when the row is gone. */
  readonly at: (state: FormState, path: string) => string | undefined
  /** The small one throws for a schema it can't read. `name` is the form's, for the message. */
  readonly describe: (schema: Schema.Top, name: string, inputs?: Readonly<Record<string, unknown>>) => Node
  readonly init: (root: Node, initial?: unknown) => FormState
  readonly change: (root: Node, state: FormState, path: string, value: unknown) => FormState
  readonly reset: (state: FormState) => FormState
  readonly decoder: <T, E>(schema: Schema.Codec<T, E>, root: Node) => Decoder<T, ValidationIssue>
  readonly format: (issue: ValidationIssue, trans?: Trans, asRows?: boolean) => FieldError
  /** The draft as people read it. */
  readonly values: (draft: unknown) => unknown
  readonly onControls?: typeof onControls
  /** What an edit of a whole list in one control keeps on show. */
  readonly inControl?: (path: string) => Shows
  readonly rowNumbers?: typeof rowNumbers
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
  lookup,
  at: ({ rowKeys }, path) => indexPath(rowKeys, path),
  describe,
  init,
  change,
  reset,
  decoder: (schema, root) => decoderFor(issuesFor(schema, root)),
  format: formatIssue,
  values: withoutPending,
  onControls,
  inControl,
  rowNumbers
}
