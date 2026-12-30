/**
 * Small forms from a Schema, for pages where every kilobyte counts.
 *
 * `make` returns an Effect UI component. Each `with…` function returns the same form with one feature more, and a page
 * downloads only the features it names.
 *
 * **Example** (A sign-up form)
 *
 * ```ts
 * import { Schema } from "effect"
 * import * as Form from "@omega-effect/form/Form"
 * import * as Messages from "@omega-effect/form/Messages"
 *
 * const SignupForm = Form.make("SignupForm", Schema.Struct({ email: Schema.NonEmptyString })).pipe(
 *   Form.withMessages(Messages.english)
 * )
 * ```
 */
import { Schema } from "effect"
import { dual } from "effect/Function"
import type { Pipeable } from "effect/Pipeable"
import type { Command, View as UiView } from "effect/ui"
import type { Html } from "effect/ui/html"
import type { Initial, RootDraft } from "../core/shape.ts"
import type { Rejection } from "../form/saving.ts"
import * as core from "./internal/core.ts"
import { leaving } from "./internal/leaving.ts"
import { h } from "./internal/html.ts"
import { errors as errorList } from "./internal/list.ts"
import { isSaving as isBusy, refusals, saving, submit as submitButton } from "./internal/saving.ts"
import type { Messages } from "./Messages.ts"

export { Rejected } from "../form/rejected.ts"

export const TypeId = "~OmegaForm/Form" as const
export type TypeId = typeof TypeId

/** What a form is made of, for the `with…` functions. */
interface Specified {
  readonly [TypeId]: core.Spec<unknown>
}

/** A form: an Effect UI component that holds the values, checks them on submit and focuses the first error. */
export interface Form<T, E, Has extends string = never, R = never> extends Specified, Pipeable {
  <M>(h: Html.H<M>, options: {
    readonly key?: string
    readonly props?: { readonly initial?: Initial<E> | undefined }
    readonly onEmit?: { readonly Submitted: (event: { readonly value: T }) => M }
    readonly view: (form: View<T, E, Has>) => UiView.Content<M>
  }): UiView.Content<M, R>
  readonly "~Has"?: (_: never) => Has
}

/** The form inside its `view`. `Has` names the `with…` functions it went through. */
export interface View<T, E, Has extends string = never> extends View.Any<Has> {
  /** The current values, encoded and not validated. */
  readonly values: RootDraft<T, E>
  readonly isDirty: boolean
  readonly isSubmitted: boolean
  readonly "~E"?: (fields: E) => E
}

export declare namespace View {
  /** The view of any form with at least these features. */
  export interface Any<Has extends string = never> extends core.Any<Has> {}
}

// SAFETY: the types of a form come from its schema and its `with…` functions, which each say what they return.
/** The form of `spec`. */
const fromSpec = (spec: core.Spec<unknown>): never => Object.assign(core.make(spec), { [TypeId]: spec }) as never

/**
 * Creates a form from a name and a Schema.
 *
 * **Example** (A form with one field)
 *
 * ```ts
 * import { Schema } from "effect"
 * import * as Form from "@omega-effect/form/Form"
 *
 * const NameForm = Form.make("NameForm", Schema.Struct({ name: Schema.NonEmptyString }))
 * ```
 *
 * @category constructors
 */
export const make = <T, E>(name: string, schema: Schema.Codec<T, E>): Form<T, E> =>
  fromSpec({
    name,
    schema,
    // SAFETY: what comes back is what the server's page was given.
    codec: Schema.Unknown as Schema.Codec<never, unknown>
  })

/**
 * Saves the values when they are right, and shows on its field what the server refuses. The form stays busy until the
 * command finishes.
 *
 * @category combinators
 */
export const withSave: {
  <T, A, R2>(
    save: (value: T) => Command.Unmatched<A, { readonly errors: ReadonlyArray<Rejection> }, R2, "Effect">
  ): <E, Has extends string, R>(self: Form<T, E, Has, R>) => Form<T, E, Has | "Form.withSave", R | R2>
  <T, E, Has extends string, R, A, R2>(
    self: Form<T, E, Has, R>,
    save: (value: T) => Command.Unmatched<A, { readonly errors: ReadonlyArray<Rejection> }, R2, "Effect">
  ): Form<T, E, Has | "Form.withSave", R | R2>
} = dual(2, (
  { [TypeId]: spec }: Specified,
  save: (value: never) => Command.Unmatched<unknown, { readonly errors: ReadonlyArray<Rejection> }, unknown, "Effect">
) => fromSpec({ ...spec, plugin: saving(save), issues: refusals }))

/**
 * Gives the form the texts of its errors.
 *
 * @category combinators
 */
export const withMessages: {
  (messages: Messages): <T, E, Has extends string, R>(
    self: Form<T, E, Has, R>
  ) => Form<T, E, Has | "Form.withMessages", R>
  <T, E, Has extends string, R>(
    self: Form<T, E, Has, R>,
    messages: Messages
  ): Form<T, E, Has | "Form.withMessages", R>
} = dual(2, ({ [TypeId]: spec }: Specified, messages: Messages) => fromSpec({ ...spec, messages }))

/**
 * Gives the control of each field an id of your own, for a page whose links, styles or scripts know the ids.
 *
 * **Example** (Ids that start with the name of the form)
 *
 * ```ts
 * import { Schema } from "effect"
 * import * as Form from "@omega-effect/form/Form"
 *
 * // The control of `email` has the id `contact-email`.
 * const ContactForm = Form.make("ContactForm", Schema.Struct({ email: Schema.NonEmptyString })).pipe(
 *   Form.withIds((path) => `contact-${path}`)
 * )
 * ```
 *
 * @category combinators
 */
export const withIds: {
  (idOf: (path: string) => string): <T, E, Has extends string, R>(self: Form<T, E, Has, R>) => Form<T, E, Has, R>
  <T, E, Has extends string, R>(self: Form<T, E, Has, R>, idOf: (path: string) => string): Form<T, E, Has, R>
} = dual(2, ({ [TypeId]: spec }: Specified, idOf: (path: string) => string) => fromSpec({ ...spec, idOf }))

/**
 * Asks before unsaved changes are lost, for a form inside `Leaving`.
 *
 * @category combinators
 */
export const withLeaving = <T, E, Has extends string, R>(
  { [TypeId]: spec }: Form<T, E, Has, R>
): Form<T, E, Has | "Form.withLeaving", R> =>
  fromSpec({ ...spec, reads: leaving })

/**
 * The `<form>` element. Every form needs it.
 *
 * @category parts
 */
export const root: (form: View.Any) => UiView.Part<"form", []> = core.root

/**
 * The submit button. It keeps the focus while the form saves.
 *
 * @category parts
 */
export const submit: (form: View.Any<"Form.withSave">) => UiView.Part<"button", []> = submitButton

/**
 * Whether the form is saving.
 *
 * @category guards
 */
export const isSaving: (form: View.Any<"Form.withSave">) => boolean = isBusy

export interface ErrorsOptions {
  readonly title: string
  /** What each field is called, by path. */
  readonly labels: Readonly<Record<string, string>>
}

/**
 * Everything that is wrong, with a link to each field. Draw it always, right before the buttons.
 *
 * @category parts
 */
export const errors: {
  (options: ErrorsOptions): (form: View.Any<"Form.withMessages">) => UiView.Content<never>
  (form: View.Any<"Form.withMessages">, options: ErrorsOptions): UiView.Content<never>
} = dual(2, (form: View.Any<"Form.withMessages">, options: ErrorsOptions) =>
  errorList(h, form, { ...options, words: form.messages }))
