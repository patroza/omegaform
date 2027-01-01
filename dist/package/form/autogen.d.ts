import { Component, type View } from "effect/ui";
import { type Selection } from "../core/form/outline.ts";
import { type Kind } from "../core/form/read.ts";
import type { Choice } from "../core/options.ts";
import { type NamedPath, type PathAt } from "../core/path.ts";
import type * as Public from "./types.ts";
import { type Spec } from "./form.ts";
import type { AnyInput, ChoiceInput, Input } from "./input-types.ts";
import { callWith, type Kit } from "./input.ts";
/** What a function in `draw` may return. */
type Drawn<M, R> = View.Content<M, R> | string | false | null | View.Children<M, R>;
/** Every name is a path without row numbers: `people.name` is the name of each person. */
export interface AutoGenOptions<E, M, R> {
    /** Draws only these fields. `"address"` takes all of it. */
    readonly pick?: ReadonlyArray<NamedPath<E>>;
    /** Leaves these out, and wins over `pick`. */
    readonly omit?: ReadonlyArray<NamedPath<E>>;
    /** These come first, each inside its own section. */
    readonly order?: ReadonlyArray<NamedPath<E>>;
    /** Labels by name, taking precedence over translations and titles. They don't apply to what `draw` renders. */
    readonly labelMap?: {
        readonly [K in NamedPath<E>]?: string;
    };
    /**
     * Renders a field, or a whole section, list or union, by hand. Pass `path` to `Input`: in a list, it points to the
     * current row.
     */
    readonly draw?: {
        readonly [K in NamedPath<E>]?: (path: PathAt<E, K>) => Drawn<M, R>;
    };
}
type Labels = ReadonlyMap<string, string | undefined>;
export interface Generated extends Selection {
    readonly labels: Labels;
}
/** The label of the choice of a union at the root or in a row, where nothing else names it. */
export declare const branchLabelOf: ({ texts }: Spec, path: string, union: Kind | undefined) => string;
type Around = Parameters<typeof callWith>[2];
export interface FieldsInput {
    <Name extends string, T, E, M = never, D = never>(form: Public.Fields<Name, E, T>, options?: AutoGenOptions<E, M, D | Component.Shared<Name>>): View.Content<M, D | Component.Shared<Name>>;
}
export declare const fieldsOf: (kit: Kit, drawn?: Around) => FieldsInput;
/**
 * Every field of a form, drawn as the schema says, with its sections, lists and unions. In a form with lists, also put
 * `Feedback.status`.
 *
 * A field left out by `omit` or `pick` is still saved. If it needs a value and nobody gives one, it stops the submit.
 *
 * **Example** (Most of it by itself)
 *
 * ```ts
 * AutoGen.fields(form, {
 *   omit: ["id"],
 *   labelMap: { "people.name": "Full name" },
 *   draw: { notes: (path) => Input.textarea(form, path) }
 * })
 * ```
 */
export declare const fields: FieldsInput;
export declare const input: AnyInput;
type Takes<V> = Input<V, never, never>;
export interface Drawing {
    readonly fields: FieldsInput;
    readonly input: AnyInput;
}
/** The inputs that take the place of those the schema picks. The names are the ones in `Input`. */
export interface Inputs {
    readonly text?: Takes<string>;
    readonly email?: Takes<string>;
    readonly number?: Takes<number>;
    readonly date?: Takes<string>;
    readonly checkbox?: Takes<boolean>;
    /** One of a list, and the branch of a union. */
    readonly radio?: Takes<Choice> | ChoiceInput<never>;
    readonly checkboxes?: Takes<ReadonlyArray<Choice>> | ChoiceInput<never, ReadonlyArray<Choice>>;
}
/**
 * The same two with other inputs, such as those of your design system. The schema still says which one a field gets.
 *
 * **Example** (A list to open instead of radio buttons)
 *
 * ```ts
 * export const Own = AutoGen.withInputs({
 *   text: Input.withDefaults(Input.text, { attrs: { class: "wide" } }),
 *   radio: Input.select
 * })
 *
 * // In a view.
 * Own.fields(form)
 * ```
 */
export declare const withInputs: (inputs: Inputs) => Drawing;
export {};
