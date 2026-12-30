/**
 * One field of a form.
 *
 * `text` draws a field with its label, description and error. `make` gives the pieces, for markup of your own.
 */
import { dual } from "effect/Function"
import type { View as UiView } from "effect/ui"
import type { At, Path } from "../core/path.ts"
import type { View } from "./Form.ts"
import { choice, type Option as InternalOption } from "./internal/choice.ts"
import { field, type Field as Internal, fieldAt } from "./internal/field.ts"
import { frame } from "./internal/frame.ts"
import { h } from "./internal/html.ts"

/** A field: its value, its errors, and the part that wires a control to it. */
export interface Field<V> extends Internal<V> {}

/** A value people can choose, and what it is called. */
export interface Option<V> extends InternalOption<V> {}

/** One option as the page draws it. */
export interface Choice {
  /** The value as text, for `key` and `value`. */
  readonly key: string
  readonly label: string
  readonly isChosen: boolean
}

export interface Options {
  readonly label: string
  /** What people need to know before they fill in the field. */
  readonly description?: string | undefined
  /** An `h.textarea` or an `h.select` in place of the `<input>`. */
  readonly control?: UiView.PartTarget<"input" | "textarea" | "select"> | undefined
}

/** The fields of a form that hold text. */
type TextPath<E> = { readonly [P in Path<E>]: [NonNullable<At<E, P>>] extends [string] ? P : never }[Path<E>]

/** Takes any form that has `P` among its `Names`. For another form, the error says what it got and what to use. */
type With<P extends string, Names extends string> = P extends Names ? unknown
  // Looked up once more, so that the error shows the names and not the type they come from.
  : { readonly "~NoSuchField": { readonly got: P; readonly use: { readonly [N in Names]: N }[Names] } }

/**
 * The field at `path`.
 *
 * **Example** (Getting a field)
 *
 * ```ts
 * Field.make(form, "email")
 * Field.make("email")(form)
 * ```
 *
 * @category constructors
 */
export const make: {
  <const P extends string>(
    path: P
  ): <T, E, Has extends string>(form: View<T, E, Has> & With<P, Path<E>>) => Field<At<E, P>>
  <T, E, Has extends string, const P extends { readonly [K in Path<E>]: K }[Path<E>]>(
    form: View<T, E, Has>,
    path: P
  ): Field<At<E, P>>
} = dual(2, field)

/**
 * What people can choose for a field, for the options of an `h.select`.
 *
 * **Example** (A select)
 *
 * ```ts
 * const topic = Field.make(form, "topic")
 *
 * topic.control(h.select).children(
 *   ...Field.choices(topic, [{ value: "order", label: "My order" }, { value: "other", label: "Something else" }])
 *     .map(({ isChosen, key, label }) => h.option.key(key).attrs({ value: key }).selected(isChosen).children(label))
 * )
 * ```
 *
 * @category parts
 */
export const choices: <V>(
  field: Field<V>,
  options: ReadonlyArray<Option<NonNullable<V>>>
) => ReadonlyArray<Choice> = choice

/**
 * Draws a text field with its label, its description and its error.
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
 * @see {@link textWith} to give the form once for many fields.
 * @category parts
 */
export const text: {
  <const P extends string>(
    path: P,
    options: Options
  ): <T, E, Has extends string>(
    form: View<T, E, Has> & View.Any<"Form.withMessages"> & With<P, TextPath<E>>
  ) => UiView.Content<never>
  // The names are written out, not as a type of their own: a wrong name then gets an error that lists the right ones.
  <T, E, Has extends string>(
    form: View<T, E, Has> & View.Any<"Form.withMessages">,
    path: { readonly [P in Path<E>]: [NonNullable<At<E, P>>] extends [string] ? P : never }[Path<E>],
    options: Options
  ): UiView.Content<never>
} = dual(3, (form: View.Any, path: string, { control = h.input, ...around }: Options): UiView.Content<never> => {
  const found = fieldAt(form, path)
  return frame(
    h,
    form,
    found,
    around,
    // SAFETY: an attribute doesn't change which element it is, and a text box sends the page no message of its own.
    (describedBy) => found.control(control.attr("aria-describedby", describedBy) as typeof control) as never
  )
})

/**
 * `text` for one form, as `Effect.runForkWith` is `Effect.runFork` for one context.
 *
 * **Example** (A form with several fields)
 *
 * ```ts
 * const text = Field.textWith(form)
 *
 * text("name", { label: "Name" })
 * text("email", { label: "Email" })
 * ```
 *
 * @category parts
 */
export const textWith = <T, E, Has extends string>(form: View<T, E, Has> & View.Any<"Form.withMessages">) =>
  (
    path: { readonly [P in Path<E>]: [NonNullable<At<E, P>>] extends [string] ? P : never }[Path<E>],
    options: Options
  ): UiView.Content<never> => text(form, path, options)
