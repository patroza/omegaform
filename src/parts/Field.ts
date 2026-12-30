/**
 * One field of a form.
 *
 * `text` draws a field with its label, description and error. `make` gives the pieces, for markup of your own.
 */
import { dual } from "effect/Function"
import type { View as UiView } from "effect/ui"
import type { Html } from "effect/ui/html"
import type { At, Path } from "../core/path.ts"
import type { View } from "./Form.ts"
import { field, type Field as Internal } from "./internal/field.ts"
import { frame } from "./internal/frame.ts"

/** A field: its value, its errors, and the part that wires a control to it. */
export interface Field<V> extends Internal<V> {}

export interface Options {
  readonly label: string
  /** What people need to know before they fill in the field. */
  readonly description?: string | undefined
  /** An `h.textarea` or an `h.select` in place of the `<input>`. */
  readonly control?: UiView.PartTarget<"input" | "textarea" | "select"> | undefined
}

/** Takes any form with a field at `P`. For another form, the error names the field. */
type With<E, P extends string> = P extends Path<E> ? unknown : { readonly "~NoSuchField": P }

/**
 * The field at `path`.
 *
 * @category constructors
 */
export const make: {
  <const P extends string>(path: P): <T, E, Has extends string>(form: View<T, E, Has> & With<E, P>) => Field<At<E, P>>
  <T, E, Has extends string, const P extends { readonly [K in Path<E>]: K }[Path<E>]>(
    form: View<T, E, Has>,
    path: P
  ): Field<At<E, P>>
} = dual(2, field)

/**
 * Draws a text field with its label, its description and its error.
 *
 * @category parts
 */
export const text = <M, T, E, Has extends string>(
  h: Html.H<M>,
  form: View<T, E, Has> & View.Any<"Form.withMessages">,
  // Written out here, not as a type of its own: a wrong name then gets an error that lists the right ones.
  path: { readonly [P in Path<E>]: [NonNullable<At<E, P>>] extends [string] ? P : never }[Path<E>],
  { control = h.input, ...around }: Options
): UiView.Content<M> => {
  // SAFETY: the type of `path` lets only fields through that hold text.
  const found: Field<string> = field(form, path as never) as never
  return frame(h, form, found, around, (describedBy) =>
    // SAFETY: an attribute doesn't change which element it is, and a text box sends the page no message of its own.
    found.control(control.attr("aria-describedby", describedBy) as typeof control) as never)
}
