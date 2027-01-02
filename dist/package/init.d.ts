/** `OmegaForm`: every module at once, for an app whose forms may use all of it. */
import { Schema } from "effect";
import type { Component, View } from "effect/ui";
import type { Html } from "effect/ui/html";
import type { At, Path } from "./core/path.ts";
import type { Initial, RowsIn } from "./core/shape.ts";
import { type TransInput } from "./core/trans.ts";
import { type AutoGenOptions } from "./form/autogen.ts";
import type { Classes } from "./form/classes.ts";
import * as Form from "./form/form.ts";
import type { InputOptions } from "./form/input-types.ts";
import { type Readable } from "./form/language.ts";
import { type PostedEntries, type Read } from "./form/posted.ts";
import type { SummaryView } from "./form/summary.ts";
import type { Drawing, Fields, FollowInitial, FormParts, FormProps, SaveWith } from "./form/types.ts";
import type { AnyOptions as AnyChoices, AnyRenderer, AttributesOf, Builtins, ChoiceOptions, ControlAttributes, Merge, NumberOptionsAt, Overrides, Usable, Wrapper } from "./ui/renderer.ts";
export type { DateParts } from "./core/date.ts";
export type { Posted, PostedEntries, Read } from "./form/posted.ts";
export type { Choice, ChoiceOption, ChoiceTexts, FieldOption } from "./core/options.ts";
export type { MessageKey, MessageParams, Messages, Trans, TransInput } from "./core/trans.ts";
export type { Attrs } from "./form/attrs.ts";
export type { Classes } from "./form/classes.ts";
export type { Summary, SummaryView } from "./form/summary.ts";
export { Rejected } from "./form/rejected.ts";
export { Leaving, type LeavingParts } from "./form/leaving.ts";
export { renderer } from "./ui/renderer.ts";
export type { AnyRenderer, Builtins, ControlAttributes, Drawn, Field, InputMessage, Merge, Numeric, NumberOptions, Renderer, TextareaAttributes, Wrapper, WrapperField } from "./ui/renderer.ts";
/** Where the texts come from: `from` is a provider of the app, and `texts` gets what it shares. */
interface TransFrom<P extends Component.Shared.Provider> {
    readonly from: P & Readable<P>;
    readonly texts: (shared: Component.Shared.Value<P>) => TransInput | undefined;
}
/** `attrs` are extra attributes for the control. `undefined` removes one. */
interface Untyped extends InputOptions {
    readonly kind?: undefined;
    readonly attrs?: ControlAttributes;
}
interface Typed<T> extends InputOptions {
    /** The renderer to use: a built-in one, such as `"textarea"`, or one passed to `init` or `extend`. */
    readonly kind: T;
    readonly attrs?: AttributesOf<T>;
}
type InForm<Name extends string> = Component.Shared<Name>;
type FormOf<Name extends string, T, E, A, R> = Drawing<Name, FormProps<E>, A, FormParts<T, E> & Fields<Name, E, T>, R> & Fields<Name, E, T>;
interface Input<Name extends string, E, Reg> {
    <M, const P extends Path<E>, const T extends keyof Reg & string, const O extends AnyChoices = never>(h: Html.H<M>, path: P & Usable<E, P, Reg, T, O[number]["value"]>, options: Typed<T> & NumberOptionsAt<E, P> & ChoiceOptions<O>): View.Node<M, InForm<Name>>;
    <M, const P extends Path<E>, const O extends AnyChoices = never>(h: Html.H<M>, path: P & Usable<E, P, Reg, never, O[number]["value"]>, options?: Untyped & NumberOptionsAt<E, P> & ChoiceOptions<O>): View.Node<M, InForm<Name>>;
}
/** What `make` returns. */
export interface Components<Name extends string, T, E, A, R, Reg> {
    /** The schema given to `make`, for `OmegaForm.read`. */
    readonly schema: Schema.Codec<T, E>;
    /**
     * The form. Its `view` receives the parts to attach to your markup. `Input`, `AutoGen`, `Errors` and `Status` work
     * only inside it.
     *
     * `Submitted` has what `save` returned, or the decoded value in a form without `save`.
     *
     * @example
     * ```ts
     * SignupForm.Form(h, {
     *   key: user.id,
     *   props: { initial: { name: user.name } },
     *   onEmit: { Submitted: ({ value }) => Message.SignedUp({ name: value.name }) },
     *   view: ({ root, submit }) =>
     *     root(h.form).children(
     *       SignupForm.Input(h, "name"),
     *       SignupForm.Errors(h),
     *       submit(h.button).children("Sign up"),
     *       SignupForm.Status(h)
     *     )
     * })
     * ```
     */
    readonly Form: FormOf<Name, T, E, A, R>;
    /**
     * The message that writes a field from another component, rendered in the `view` of `Form`. It counts as a user
     * edit: it updates visible errors and never shows new ones.
     *
     * In a list, build the path from `row.path`: it follows the row and does nothing once the row is removed. With
     * `people.0.city`, a slow lookup could write to another person's row. If the whole list is replaced in the
     * meantime, `row.path` points to the new row in the same position.
     *
     * @example
     * ```ts
     * update: ($) => $.send(AddressForm.Form, AddressForm.write("city", "Roma"))
     * ```
     */
    readonly write: <const P extends string = Path<E>>(path: P & Path<E>, value: Initial<At<E, P>>) => Form.Message;
    /**
     * One field, with its label, hint, tip and error. The schema chooses the control; `kind` selects another control
     * for the same type.
     *
     * @example
     * ```ts
     * SignupForm.Input(h, "email")
     * SignupForm.Input(h, "notes", { kind: "textarea", hint: "Only we read them" })
     * TeamForm.Input(h, `${person.path}.name`) // in a row of `array("people")`
     * OwnerForm.Input(h, "pet._tag", { label: "Pet" }) // the choice of a union
     * ```
     */
    readonly Input: Input<Name, E, Reg>;
    /**
     * Every field of the schema, with sections, rows and unions. It doesn't include `Errors`, `Status` or the submit
     * button. A field it can't render, such as a record, is omitted with a console warning.
     *
     * A field excluded by `omit` or `pick` is still saved. If it is required and has no value in `initial`, no schema
     * default and no `Input` elsewhere, it blocks submission.
     *
     * @example
     * ```ts
     * SupplierForm.AutoGen(h, {
     *   omit: ["id"],
     *   labelMap: { "people.name": "Full name" },
     *   draw: { notes: (path) => SupplierForm.Input(h, path, { kind: "textarea" }) }
     * })
     * ```
     */
    readonly AutoGen: <M, D = never>(h: Html.H<M>, options?: AutoGenOptions<E, M, D | InForm<Name>>) => View.Node<M, D | InForm<Name>>;
    /**
     * The error summary, with a link to each field rendered by `Input` or `AutoGen`. It receives focus after a failed
     * submission, unless focus moved elsewhere while the form was saving. Always render it right before the buttons,
     * even when there are no errors.
     *
     * @example
     * ```ts
     * SignupForm.Errors(h),
     * submit(h.button).children("Sign up")
     * ```
     */
    readonly Errors: <M>(h: Html.H<M>) => View.Node<M, InForm<Name>>;
    /**
     * Announces to screen readers when the form is saving or a row is removed. Always render it in forms with `save` or
     * rows. It doesn't announce a successful save: that is up to the page.
     *
     * @example
     * ```ts
     * submit(h.button).children("Sign up"),
     * SignupForm.Status(h)
     * ```
     */
    readonly Status: <M>(h: Html.H<M>) => View.Node<M, InForm<Name>>;
}
type MakeOptions<E> = {
    /** Where `trans` looks for labels first: with `"signup"`, the label for `name` is `signup.fields.name`. */
    readonly i18nNamespace?: string;
    /**
     * The lists saved without the rows nobody filled in: `"all"`, or their names, such as `["people.phones"]`. The
     * schema checks the empty rows of the others as any other row. While something else is wrong, the rows stay on the
     * page.
     */
    readonly omitUnfilledRows?: "all" | ReadonlyArray<RowsIn<E>>;
};
/** `Needs` is what every form requires above it: the provider its texts come from, or nothing. */
export interface Make<Reg, Needs = never> {
    /**
     * Creates the components for a form that saves on its own. Call it once, outside any `view`.
     *
     * @example
     * ```ts
     * const SignupForm = OmegaForm.make("SignupForm", Signup, {
     *   save: (signup) => SaveSignup.make({ signup })
     * })
     * ```
     */
    <const Name extends string, T, E, A, R>(name: Name, schema: Schema.Codec<T, E>, options: MakeOptions<E> & {
        /**
         * Maps the decoded value to the command that saves it. The form stays busy until the command finishes, so always
         * finish it, even after a timeout, with either a value for `Submitted` or a `Rejected`.
         */
        readonly save: SaveWith<T, A, R>;
        /**
         * With `true`, a form with nothing unsaved starts again when `initial` changes, for example when somebody else
         * has saved the same record. While something is unsaved, all of the form waits, also the fields nobody
         * touched: it takes the newest `initial` only after a save, a reset or undoing the edit. So a new revision number
         * never stands under an old text. The same values in a new object change nothing.
         *
         * A server may write a value its own way, such as `19.95` for `19.9500`, and `initial` stays as it was. To show
         * that too, give a function: it gets what `save` succeeded with and the value sent, and returns the new
         * `initial`. Write it after `save`, or TypeScript doesn't know the type of the result yet.
         *
         * @example
         * ```ts
         * { save, followInitial: (profile) => profile }
         * ```
         */
        readonly followInitial?: FollowInitial<NoInfer<T>, NoInfer<E>, NoInfer<A>>;
        /**
         * With a function in `followInitial`, its values also take the place of what people changed while the form was
         * saving. Without `answerWins`, such a change stays, and the form leaves the answer.
         */
        readonly answerWins?: boolean;
    }): Components<Name, T, E, A, R | Needs, Reg>;
    /**
     * Creates the components for a form that only validates: `Submitted` receives the decoded value. Call it once,
     * outside any `view`. To save, pass `save`.
     *
     * @example
     * ```ts
     * const SearchForm = OmegaForm.make("SearchForm", Search)
     * ```
     */
    <const Name extends string, T, E>(name: Name, schema: Schema.Codec<T, E>, options?: MakeOptions<E> & {
        readonly save?: undefined;
        /** With `true`, a form with nothing unsaved starts again when `initial` changes. */
        readonly followInitial?: boolean;
    }): Components<Name, T, E, T, Needs, Reg>;
}
type LookOptions = {
    /** Renders the markup around each control: label, hint, error and tip. */
    readonly wrapper?: Wrapper;
    /** Renders the content of `Errors` when there are errors to fix. */
    readonly errors?: SummaryView;
    /** CSS classes by part, such as `{ label: "font-medium" }`. A custom `wrapper` or `errors` doesn't get them. */
    readonly classes?: Classes;
};
type BaseOptions = LookOptions & {
    /**
     * Translations: messages by key, or an i18n library function. Omitted keys stay as in the base, or in English. For a
     * language that changes while the page is open, pass `{ from, texts }`.
     */
    readonly trans?: TransInput;
};
type FromOptions<P extends Component.Shared.Provider> = LookOptions & {
    /**
     * For an app in several languages: `from` is the provider that already shares the language, and `texts` turns what it
     * shares into messages. When it changes, so do labels and visible errors, and what people typed stays. A form
     * without the provider above it doesn't compile. The `trans` in the props of `Form` goes over it.
     *
     * Return dictionaries kept in constants: `texts` runs on every render.
     *
     * @example
     * ```ts
     * OmegaForm.init({ trans: { from: Settings, texts: ({ language }) => dictionaries[language] } })
     * ```
     */
    readonly trans: TransFrom<P>;
};
type InputsOption<I> = {
    /**
     * Custom renderers by `kind`, alongside the built-in ones. Using a built-in name, such as `boolean`, overrides it in
     * every form.
     */
    readonly inputs: I & Overrides<I>;
};
type NoInputs = {
    readonly inputs?: never;
};
/** The settings that forms share. It never changes: `extend` returns a new one. */
export interface Base<Reg, Needs = never> {
    readonly make: Make<Reg, Needs>;
    readonly extend: Extend<Reg, Needs>;
}
export interface Extend<Reg, Needs = never> {
    <const I extends Readonly<Record<string, AnyRenderer>>, P extends Component.Shared.Provider>(options: FromOptions<P> & InputsOption<I>): Base<Merge<Reg, I>, Component.Shared.Of<P>>;
    <P extends Component.Shared.Provider>(options: FromOptions<P> & NoInputs): Base<Reg, Component.Shared.Of<P>>;
    /**
     * Creates another base from this one, for a group of forms that needs more. What is given later wins: key by key for
     * `trans`, `classes` and `inputs`, whole for `wrapper` and `errors`.
     *
     * @example
     * ```ts
     * export const form = OmegaForm.init({ trans: italian })
     * export const adminForm = form.extend({ classes: { label: "font-medium" } }) // still in Italian
     * ```
     */
    (options: BaseOptions & NoInputs): Base<Reg, Needs>;
    /**
     * Creates another base from this one, with more custom inputs. What is given later wins: key by key for `trans`,
     * `classes` and `inputs`, whole for `wrapper` and `errors`.
     *
     * @example
     * ```ts
     * export const form = OmegaForm.init({ inputs: { rating } })
     * export const adminForm = form.extend({ inputs: { color } }) // has rating and color
     * ```
     */
    <const I extends Readonly<Record<string, AnyRenderer>>>(options: BaseOptions & InputsOption<I>): Base<Merge<Reg, I>, Needs>;
}
export interface Init {
    <const I extends Readonly<Record<string, AnyRenderer>>, P extends Component.Shared.Provider>(options: FromOptions<P> & InputsOption<I>): Base<Merge<Builtins, I>, Component.Shared.Of<P>>;
    <P extends Component.Shared.Provider>(options: FromOptions<P> & NoInputs): Base<Builtins, Component.Shared.Of<P>>;
    /**
     * Creates the settings that an app's forms share, not a form: `make` creates each form from them. Call it once, in a
     * module that every form imports. A form that shares nothing needs only `OmegaForm.make`.
     *
     * @example
     * ```ts
     * // form.ts
     * export const form = OmegaForm.init({ trans: { "form.optional": "opzionale" } })
     *
     * // signup.ts
     * const SignupForm = form.make("SignupForm", Signup)
     * ```
     */
    (options?: BaseOptions & NoInputs): Base<Builtins>;
    /**
     * Creates the settings that an app's forms share, with custom inputs. Call it once, in a module that every form
     * imports.
     *
     * @example
     * ```ts
     * export const form = OmegaForm.init({ inputs: { rating } })
     *
     * const ReviewForm = form.make("ReviewForm", Review)
     * ReviewForm.Input(h, "score", { kind: "rating" })
     * ```
     */
    <const I extends Readonly<Record<string, AnyRenderer>>>(options: BaseOptions & InputsOption<I>): Base<Merge<Builtins, I>>;
}
export declare const make: Make<Builtins>;
export declare const init: Init;
interface Drawn<Name extends string, T, E> {
    readonly schema: Schema.Codec<T, E>;
    readonly Form?: Fields<Name, E, T>;
}
/**
 * What the browser posted, checked as `Posted.read` does. `state` draws the form again: pass it to `Form` as `from`.
 */
export declare const read: <T, E, Name extends string = string>({ Form: drawn, schema }: Drawn<Name, T, E>, data: PostedEntries, options?: {
    /** The `initial` the page was drawn with. A field the page doesn't draw keeps its value from here. */
    readonly initial?: Initial<E> | undefined;
}) => Read<T>;
