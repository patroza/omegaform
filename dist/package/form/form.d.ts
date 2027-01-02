/** The smallest form: it starts from a schema, takes edits, and checks on submit. The rest a page names adds itself. */
import { type Pipeable, Schema, type SchemaAST as AST } from "effect";
import { Command, Component, Renderer, View } from "effect/ui";
import { Html } from "effect/ui/html";
import type * as Public from "./types.ts";
import type { Fill } from "../core/form/blank.ts";
import { type Found } from "../core/form/check.ts";
import { changed, type Model, pathIn, type Reads, type Rules } from "../core/form/model.ts";
import type { Selection } from "../core/form/outline.ts";
import type { Words } from "../core/form/words.ts";
import type { Params } from "../core/trans.ts";
import type { Classes, Dress } from "./classes.ts";
import type { Generated } from "./autogen.ts";
import type { DrawWith, Wrap } from "./input.ts";
import { type Unsaved } from "./unsaved.ts";
export { changed, type Model, pathIn };
export interface Next<R = never> {
    readonly model: Model;
    readonly run?: ReadonlyArray<Command.Command<Message | Component.Noop, R>>;
    readonly submitted?: {
        readonly value: unknown;
    };
}
/** What a part of the page does to the form it is in. It comes with the message, so the form needn't know it. */
export type Step<V, R = never> = (model: Model, value: V, form: Spec, props?: {}) => Next<R>;
/** A form as data. A `with…` function gives it back with one thing changed. */
export interface Spec extends Rules {
    readonly name: string;
    readonly key: FormKey;
    readonly submit: Step<undefined>;
    /** Takes the secrets out of what the form starts from. A form without it has none. */
    readonly open?: <V>(initial: V) => V;
    readonly begin: (props: Page["props"], form: Spec) => Model;
    readonly props?: Schema.Struct.Fields;
    /** How the state goes from the server to the browser. Without it, only what JSON says as it is. */
    readonly state?: Schema.Codec<Model>;
    /** What a `Leaving` above it hears, and what happens when people leave their changes. */
    readonly leaving?: {
        readonly report: (model: Model, props: {}, id: IdOf) => Unsaved;
        readonly onChange: () => Message;
    };
    /** People land on it after a refused submit, and its entries take them to each field. */
    readonly summary?: {
        readonly id: string;
        readonly focus: () => ReadonlyArray<Command.Command<Component.Noop>>;
    };
    readonly classes?: Classes;
    readonly dress?: Dress;
    readonly values?: Reads;
    /** What else the component reads, and the form with what comes from there and from its props. */
    readonly reads?: {};
    readonly live?: (form: Spec, props: {}, reads: {}) => Spec;
    readonly wrap?: Wrap;
    /** The id of the control at a path, when the app says it. */
    readonly idOf?: (path: string) => string;
    readonly draw?: DrawWith;
    readonly through?: <V, R>(step: Step<V, R>) => Step<V, R>;
    readonly onProps?: (props: Page["props"], previous: Page["props"]) => Message | undefined;
    readonly onPress?: (click: {
        readonly pointerType: string;
    }) => Message | undefined;
    /** `within` when the focus stays in the form. */
    readonly onLeave?: (left: {
        readonly within: boolean;
    }) => Message | undefined;
    /** Whether `Posted.read` can read what the browser posts. */
    readonly takesPosts?: true;
    readonly found: (model: Model, form: Spec) => ReadonlyArray<Found>;
    /** Writes the `_tag` of a tagged union, filling in the new branch. */
    readonly branch?: Step<{
        readonly path: string;
        readonly value: unknown;
    }>;
    /** The draft without the rows a submit leaves out. */
    readonly filled?: Fill;
    /** Re-applies check wrappers when `withSecrets` compiles a new decoder for the opened AST. */
    readonly recheck?: (check: Rules["check"], ast: AST.AST) => {
        readonly check: Rules["check"];
        readonly filled?: Fill;
    };
    /** Whether a field that isn't on the page has no value. */
    readonly lacks?: (model: Model) => boolean;
    readonly say?: (found: Found, model: Model, form: Spec, words?: Words) => string | undefined;
    readonly texts?: (key: string, params?: Params, words?: Words) => string | undefined;
}
/** What an input or a summary brings along, as a `with…` function would add it. */
export type Brings = (form: Spec, from: Report, page: Page) => Spec;
export interface Page {
    readonly parts: ReadonlyArray<Report>;
    readonly props: {
        readonly initial?: unknown;
    };
    readonly model?: Model;
}
export type IdOf = (name: string) => string;
export interface Report {
    /** Empty for a summary. */
    readonly path: string;
    readonly label?: string | undefined;
    readonly id: string;
    readonly kit: {
        readonly brings?: Brings;
        readonly words?: Words;
        /** The row numbers a summary adds to a label given to the input. */
        readonly rows?: "all" | "outer";
        readonly leavesOut?: (selection: Selection) => (name: string, ast: AST.AST) => boolean;
    };
    readonly generated?: Generated;
    /** Where it draws another input, for which its own `rows` count. */
    readonly around?: string;
}
/** A form with what the parts on the page bring, each once. */
export declare const using: (form: Spec, page: Page) => Spec;
/** A submit is a step too: the one of the form. An enum of `UiSchema` would bring its matching along. */
export declare const Message: Schema.TaggedStruct<"Asked", {
    readonly step: Schema.declare<Step<never, never>, unknown>;
    readonly value: Schema.Unknown;
}>;
export interface Message {
    readonly _tag: "Asked";
    readonly step: Step<never>;
    readonly value: unknown;
}
export declare const ask: <V, R>(step: Step<V, R>, value: V) => Message;
export interface Shared {
    readonly parts: ReadonlyArray<Report>;
    readonly model: Model;
    readonly form: Spec;
    readonly found: ReadonlyArray<Found>;
}
export interface Inside extends Omit<Shared, "parts"> {
    readonly page: Pick<Component.PartsHelper<Message, unknown, Html.Elements>, "part" | "id">;
}
export type FormKey = Component.SharedKey<"OmegaForm", Shared, Message, Report>;
/** Makes a component once for each form, so that inside another form it still reads its own. */
export declare const perForm: <C extends {}>(make: (key: FormKey) => C) => (form: {}) => C;
/** A step on a field, wherever its row is now. When the row is gone, so is what the step is about. */
export declare const within: <V extends {
    readonly path: string;
}, R = never>(step: Step<V, R>) => Step<V, R>;
export declare const change: Step<{
    readonly path: string;
    readonly value: unknown;
}, never>;
export declare const leave: Step<{
    readonly path: string;
}, never>;
/** For what the types can't rule out. Better no page than a wrong value. */
export declare const stop: ({ name }: Spec, why: string) => never;
export declare const Root: Renderer.Ref<HTMLFormElement>;
/** It keeps the focus while the form saves, so it is never `disabled`. */
export declare const SubmitButton: Renderer.Ref<HTMLButtonElement>;
/** Does something with an element of the form. No DOM in a test host. */
export declare const withElement: <E extends HTMLElement>(name: string, ref: Renderer.Ref<E>, act: (element: E) => void) => Command.Factory<{}, Component.Noop, false, never>;
/** What the parts on the page bring can change what a submit does. */
export declare const submitNow: Step<undefined>;
export declare const toWrong: ({ summary }: Spec) => readonly Command.Command<Component.Noop, never>[];
export declare const fromSpec: (form: Spec) => Component.Headless<{
    readonly initial?: unknown;
}, {
    readonly _tag: "Submitted";
    readonly value: unknown;
}, {
    root: (<B extends View.PartTarget<"form">>(element: B) => ReturnType<B["attr"]>) & Pick<View.Part<"form", [], never>, "~R">;
    page: Component.PartsHelper<{
        readonly _tag: "Asked";
        readonly step: Step<never, never>;
        readonly value: unknown;
    }, {
        readonly initial?: unknown;
    }, Html.Elements> & {
        readonly reads: Component.SharedValues<{
            readonly leaving: {
                onChange?: () => Message;
                provider: Component.SharedKey<"OmegaFormLeaving", number, import("./unsaved.ts").LeavingInside, Unsaved, Component.Shared<"OmegaFormLeaving">>;
                optional: true;
                report: (model: Model, props: {}, id: IdOf) => Unsaved;
            };
        }>;
    } & {
        readonly collected: readonly Report[];
    };
    model: Model;
    form: Spec;
    found: readonly Found[];
    values: unknown;
    isDirty: boolean;
    submitted: boolean;
    saving: boolean;
    submit: View.Part<"button", [], never>;
}, never, {
    readonly _tag: "Asked";
    readonly step: Step<never, never>;
    readonly value: unknown;
}, Component.Shared<"OmegaForm">, Shared, Report, FormKey, Model, {
    readonly _tag: "Asked";
    readonly step: Step<never, never>;
    readonly value: unknown;
}, {}> & {
    form: Spec;
};
export type Form = ReturnType<typeof fromSpec>;
/** A form that can't say yet what is wrong. No page draws it: its errors would have no words. */
export interface Untold<out F> extends Pipeable.Pipeable {
    (h: "This form has no texts. Give it some with Form.withMessages(form, Messages.english)"): never;
    readonly form: Spec;
    readonly "~Told"?: F;
}
export type Told<F> = F extends Untold<infer Form> ? Form : F;
export declare const make: <const Name extends string, T, E>(name: Name, schema: Schema.Codec<T, E>) => Untold<Public.Form<Name, T, E>>;
