/** The rows of a list in a form. */
import { dual } from "effect/Function"
import type { View as UiView } from "effect/ui"
import type { View } from "./Form.ts"
import { type RowParts, rows } from "./internal/rows.ts"

/** The rows of one list, and the button that adds one. */
export interface Rows<Path extends string> {
  readonly rows: ReadonlyArray<RowParts<`${Path}.${number}`>>
  readonly add: UiView.Part<"button", []>
}

/**
 * The rows of the list at `path`.
 *
 * @category constructors
 */
export const make: {
  <const P extends string>(path: P): (form: View.Any) => Rows<P>
  <const P extends string>(form: View.Any, path: P): Rows<P>
} = dual(2, rows)
