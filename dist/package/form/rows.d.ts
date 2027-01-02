import { Command, Component, View } from "effect/ui";
import { type Path } from "../core/path.ts";
import type { Listed } from "../core/shape.ts";
import { type Dress } from "./classes.ts";
import type { InView, ListParts } from "./types.ts";
import { type Inside, type Message } from "./form.ts";
/** Taking out a row takes its button too, and the focus with it. */
export declare const FocusRow: Command.Factory<{
    readonly path: string;
    readonly mark: string;
    readonly inside: boolean;
}, Component.Noop, false, never>;
export declare const dressOf: ({ form }: Inside) => Dress;
export declare const buttonsFor: (inside: Inside) => (mark: "row-add" | "row-remove" | "section-add" | "section-remove", message: Message, attrs: Readonly<Record<string, string | undefined>>) => View.Part<"button", [], never>;
export declare const partsOf: (inside: Inside, given: string) => ListParts;
export interface ListAt<P extends string> {
    <Name extends string, E, T>(form: InView<Name, E, T> & (P extends Path<E> ? [P & Listed<E, P>] extends [never] ? {
        readonly "~NoListAt": P;
    } : unknown : {
        readonly "~NoSuchField": P;
    })): ListParts<`${P}.${number}`>;
}
interface Make {
    <Name extends string, E, T>(form: InView<Name, E, T>): <const P extends Path<E>>(path: P & Listed<E, P>) => ListParts<`${P}.${number}`>;
    <const P extends string>(path: P): ListAt<P>;
    <Name extends string, E, T, const P extends Path<E>>(form: InView<Name, E, T>, path: P & Listed<E, P>): ListParts<`${P}.${number}`>;
}
/**
 * The rows of a list, its error, and the button that adds one.
 *
 * **Example** (People with a name)
 *
 * ```ts
 * const people = Rows.make(form, "people")
 *
 * people.rows.map((person) =>
 *   person.root(h.fieldset).children(
 *     person.title(h.legend).children(`Person ${person.index + 1}`),
 *     Input.text(form, `${person.path}.name`),
 *     person.remove(h.button).children("Remove")
 *   )
 * ),
 * people.error(h.p),
 * people.add(h.button).children("Add another person")
 * ```
 */
export declare const make: Make;
export {};
