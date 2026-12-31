import { Schema } from "effect";
import type { Html } from "effect/ui/html";
import { type Choice } from "../core/options.ts";
import type { Attrs } from "../form/attrs.ts";
import type { Field } from "./renderer.ts";
export declare const OptionProps: Schema.Struct<{
    readonly value: Schema.declare<Choice, unknown>;
    readonly key: Schema.String;
    readonly label: Schema.String;
    readonly remove: Schema.String;
}>;
export declare const ChoiceTextsProps: Schema.Struct<{
    readonly clear: Schema.String;
    readonly noMatch: Schema.String;
    readonly close: Schema.String;
    readonly removed: Schema.String;
}>;
/** The values of a control that the browser doesn't send by itself, or an empty one when there are none. */
export declare const sentWith: <M>(h: Html.H<M>, attrs: Attrs, selected: ReadonlyArray<string>) => Html.VoidElement<M, never, Html.EventsOf<"input">, HTMLInputElement, "input">[];
/** `undefined` when an option stands for empty text, where clearing would choose it again. */
export declare const clearName: ({ canClear, texts }: Pick<Field<Choice>, "canClear" | "texts">) => string | undefined;
