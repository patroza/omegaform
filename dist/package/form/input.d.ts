import { Schema } from "effect";
import type { View as UiView } from "effect/ui";
import type * as Public from "./input-types.ts";
import { Html } from "effect/ui/html";
import { ask, type Brings, type Message, type Model, type Spec } from "./form.ts";
import { type Kind } from "../core/form/read.ts";
import type { Words } from "../core/form/words.ts";
import type { Params } from "../core/trans.ts";
import { type Attrs } from "./attrs.ts";
import { type Classes } from "./classes.ts";
import type { Found } from "../core/form/check.ts";
export interface Options {
    readonly label?: string;
    readonly hint?: string;
    readonly tip?: string;
    readonly required?: boolean;
    readonly validateOnBlur?: boolean;
    readonly attrs?: Attrs;
}
/** What the form knows about a field. The field is drawn again only when some of it changes. */
interface About {
    readonly form: Spec;
    readonly path: string;
    /** The same with the keys of the rows around it, for what it sends: a row that moved is still the same row. */
    readonly target: string;
    readonly kind: Kind | undefined;
    readonly value: unknown;
    readonly kept: ReadonlyArray<unknown> | undefined;
    readonly more: ReadonlyArray<unknown> | undefined;
    readonly busy: Model["busy"];
    /** Of the control. Its label has the same with `-label`, and what it `says` with the name of each. */
    readonly id: string;
    readonly label: string;
    readonly says: Readonly<Record<"hint" | "error" | "tip", string | undefined>>;
    readonly required: boolean;
}
export interface Field<V = unknown> extends Omit<About, "value"> {
    readonly value: V;
    readonly attrs: Attrs;
    readonly classes: Classes;
    readonly given: Options;
    /** `undefined` empties the field. */
    readonly change: (value: V | undefined) => Message;
    readonly ask: typeof ask;
    readonly blur: () => Message | undefined;
    readonly text: (key: string, params?: Params) => string | undefined;
    readonly control: <B extends {
        readonly attrs: (attrs: Attrs) => B;
    }>(builder: B) => B;
    readonly wrap: (control: UiView.Content<Message>, options?: {
        readonly labelBeside?: boolean;
    }) => UiView.Content<Message>;
}
type H = Html.H<Message>;
export type Draw = (h: H, field: Field) => UiView.Content<Message>;
export type Mark = "secret" | "time";
export type DrawWith = (kit: Kit, h: H, field: Field) => UiView.Content<Message>;
export interface Kit {
    readonly draw: Draw;
    readonly words?: Words;
    readonly rows?: "all" | "outer";
    readonly wrap?: Wrap;
    /** What a post has to say about its text. */
    readonly mark?: Mark;
    /** What its values need of the form, such as a day that exists. */
    readonly brings?: Brings;
    /** Whether the field needs an answer, when the schema at its path can't say. */
    readonly required?: (form: Spec, model: Model, path: string) => boolean | undefined;
    /** The names under which it keeps something about its field in the state of the form. */
    readonly keeps?: ReadonlyArray<string>;
    /** What it needs from the rest of the form to draw. */
    readonly more?: (form: Spec, model: Model, path: string, found: ReadonlyArray<Found>) => ReadonlyArray<unknown>;
    /** Where the value of the field at a path is, when it isn't all of it. */
    readonly at?: (path: string) => string;
}
export declare const labelOf: (form: Spec, path: string, kind: Kind | undefined) => string;
/**
 * Puts the label, hint, error and tip around a control. `isBeside` for a checkbox, whose label comes after it: a kit
 * that asks for it brings the `wrap` that knows it.
 */
export type Wrap = (h: H, field: Field, control: UiView.Content<Message>, isBeside: boolean) => UiView.Content<Message>;
export declare const lineOf: (h: H, { classes, id, says }: Field, name: "hint" | "error" | "tip") => Html.Element<{
    readonly _tag: "Asked";
    readonly step: import("./form.ts").Step<never, never>;
    readonly value: unknown;
}, never, Html.Events, HTMLParagraphElement, "p"> | null;
export declare const nameOf: (h: H, { classes, id, label }: Field, optional: string | null) => Html.Element<{
    readonly _tag: "Asked";
    readonly step: import("./form.ts").Step<never, never>;
    readonly value: unknown;
}, never, Html.Events, HTMLLabelElement, "label">;
export declare const wrap: Wrap;
export declare const kitProps: {
    kit: Schema.declare<Kit, Kit>;
    options: Schema.declare<Options, Options>;
};
/** `componentOf` draws the field, when it isn't the input itself. */
export declare const callWith: (kit: Kit, args: ReadonlyArray<unknown>, componentOf?: (form: {}) => import("effect/ui/Component").Component<"OmegaFormInput", {
    readonly kit: Kit;
    readonly options: Options;
    readonly path: string;
}, null, never, never, import("effect/ui/Component").Shared<"OmegaForm">, Html.Elements, {}, never>) => never;
export declare const typed: ({ change, form, kind, path, value }: Field) => {
    text: string;
    onInput: ({ value }: {
        readonly value: string;
    }) => {
        readonly _tag: "Asked";
        readonly step: import("./form.ts").Step<never, never>;
        readonly value: unknown;
    };
};
export declare const drawText: (type: string, own: Attrs) => Draw;
export declare const textKit: Kit;
/**
 * A text in one line. Use `Input.email` for an email address: this one takes such a field too, but it has no autofill,
 * and only says "Enter a valid value" when the address is wrong.
 */
export declare const text: Public.TextInput;
export declare const passwordKit: Kit;
export declare const password: Public.TextInput;
/**
 * The same input with other defaults, for any form or for one. The given input stays as it is. What comes later wins:
 * the call, then the last defaults, then the ones before. `attrs` merge one by one.
 *
 * **Example** (More from one input)
 *
 * ```ts
 * const text = Input.text(SupplierForm, { validateOnBlur: true })
 * const requiredText = Input.withDefaults(text, { required: true })
 * ```
 *
 * @category combinators
 */
export declare const withDefaults: Public.WithDefaults;
export {};
