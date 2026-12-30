/**
 * One field of a form.
 *
 * `text` draws a field with its label, description and error. `make` gives the pieces, for markup of your own.
 */
import { Predicate } from "effect"
import { dual } from "effect/Function"
import type { View as UiView } from "effect/ui"
import type { At, Path } from "../core/path.ts"
import type { View } from "./Form.ts"
import { bindable } from "./internal/bindable.ts"
import { type Field as Internal, fieldAt } from "./internal/field.ts"
import { frame } from "./internal/frame.ts"
import { h } from "./internal/html.ts"

/** A field: its value, its errors, and the part that wires a control to it. */
export interface Field<V> extends Internal<V> {}

export interface Options {
  readonly label: string
  /** What people need to know before they fill in the field. */
  readonly description?: string | undefined
  /** An `h.textarea` or an `h.select` in place of the `<input>`. */
  readonly control?: UiView.PartTarget<"input" | "textarea" | "select"> | undefined
}

type FormFirst = [form: View.Any, path: string]
type PathFirst = [path: string, form: View.Any]

// A form that is bound comes back from `dual` as the second argument.
const isPathFirst = (args: FormFirst | PathFirst): args is PathFirst => Predicate.isString(args[0])

/** Takes any form with a field at `P`. For another form, the error names the field. */
type With<E, P extends string> = P extends Path<E> ? unknown : { readonly "~NoSuchField": P }

/** Takes any form with a text at `P`. For another form, the error names the field. */
type WithText<E, P extends string> =
  & With<E, P>
  & ([NonNullable<At<E, P>>] extends [string] ? unknown : { readonly "~NotText": P })

/**
 * The field at `path`. With the form alone, it is bound to that form.
 *
 * **Example** (Both orders, and a form bound once)
 *
 * ```ts
 * Field.make(form, "email")
 * Field.make("email")(form)
 *
 * const field = Field.make(form)
 * field("email")
 * ```
 *
 * @category constructors
 */
export const make: {
  <const P extends string>(path: P): <T, E, Has extends string>(form: View<T, E, Has> & With<E, P>) => Field<At<E, P>>
  <T, E, Has extends string>(
    form: View<T, E, Has>
  ): <const P extends { readonly [K in Path<E>]: K }[Path<E>]>(path: P) => Field<At<E, P>>
  <T, E, Has extends string, const P extends { readonly [K in Path<E>]: K }[Path<E>]>(
    form: View<T, E, Has>,
    path: P
  ): Field<At<E, P>>
} = dual(2, (...args: FormFirst | PathFirst) => isPathFirst(args) ? fieldAt(args[1], args[0]) : fieldAt(...args))

/**
 * Draws a text field with its label, its description and its error. With the form alone, it is bound to that form.
 *
 * **Example** (One field for several forms)
 *
 * ```ts
 * const email = Field.text("email", { label: "Email" })
 *
 * // In the view of any form with a text at `email`:
 * email(form)
 * ```
 *
 * **Example** (A form bound once)
 *
 * ```ts
 * const text = Field.text(form)
 * text("name", { label: "Name" })
 * text("email", { label: "Email" })
 * ```
 *
 * @category parts
 */
export const text: {
  <const P extends string>(
    path: P,
    options: Options
  ): <T, E, Has extends string>(
    form: View<T, E, Has> & View.Any<"Form.withMessages"> & WithText<E, P>
  ) => UiView.Content<never>
  // The names are written out, not as a type of their own: a wrong name then gets an error that lists the right ones.
  <T, E, Has extends string>(form: View<T, E, Has> & View.Any<"Form.withMessages">): (
    path: { readonly [P in Path<E>]: [NonNullable<At<E, P>>] extends [string] ? P : never }[Path<E>],
    options: Options
  ) => UiView.Content<never>
  <T, E, Has extends string>(
    form: View<T, E, Has> & View.Any<"Form.withMessages">,
    path: { readonly [P in Path<E>]: [NonNullable<At<E, P>>] extends [string] ? P : never }[Path<E>],
    options: Options
  ): UiView.Content<never>
} = bindable((form: View.Any, path: string, { control = h.input, ...around }: Options) => {
  const found = fieldAt(form, path)
  return frame(h, form, found, around, (describedBy) => found.control(control).attr("aria-describedby", describedBy))
})
