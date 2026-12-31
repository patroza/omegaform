import type { AnyRenderer, Field as ForRenderer, Renderer } from "../ui/renderer.ts";
import { type Brings, type Message, type Model, type Spec } from "./form.ts";
import { type Draw, type Field, type Kit } from "./input.ts";
/** What only some renderers read. */
interface Extra extends Pick<ForRenderer<unknown>, "canClear" | "labelId" | "numeric" | "options" | "texts"> {
    readonly clear: () => Message;
}
export declare const drawnBy: ({ render }: AnyRenderer) => (h: Parameters<Draw>[0], field: Field & Partial<Extra>) => never;
export declare const choicesOf: ({ given, label, more, text, value }: Field) => {
    options: readonly import("../core/options.ts").FieldOption[];
    texts: import("../core/options.ts").ChoiceTexts;
    canClear: boolean;
};
export declare const choosing: (renderer: AnyRenderer) => Draw;
export declare const items: Brings;
/** What an empty field would hold, and then what there is to choose from. */
export type Offered = readonly [empty: unknown, ...values: ReadonlyArray<unknown>];
/** A field of a union may be in several of its branches. */
export declare const offered: (form: Spec, { draft }: Model, path: string) => Offered;
export declare const choiceKit: (ast: AnyRenderer) => Kit;
export declare const choiceWith: <V>(renderer: Renderer<V>, args: ReadonlyArray<unknown>, kitFor?: (ast: AnyRenderer) => Kit) => never;
export {};
