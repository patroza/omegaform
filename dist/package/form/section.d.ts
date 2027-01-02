import { type Path } from "../core/path.ts";
import type { Missable } from "../core/shape.ts";
import { type Inside } from "./form.ts";
import type { InView, SectionParts } from "./types.ts";
export declare const sectionOf: (inside: Inside, given: string) => SectionParts;
export interface SectionAt<P extends string> {
    <Name extends string, E, T>(form: InView<Name, E, T> & (P extends Path<E> ? [P & Missable<E, P>] extends [never] ? {
        readonly "~NotOptionalStructAt": P;
    } : unknown : {
        readonly "~NoSuchField": P;
    })): SectionParts;
}
interface Optional {
    <Name extends string, E, T>(form: InView<Name, E, T>): <const P extends Path<E>>(path: P & Missable<E, P>) => SectionParts;
    <const P extends string>(path: P): SectionAt<P>;
    <Name extends string, E, T, const P extends Path<E>>(form: InView<Name, E, T>, path: P & Missable<E, P>): SectionParts;
}
/**
 * The parts of a struct that can be missing, such as a second address: the button that adds it, or its container with
 * the button that takes it away.
 *
 * **Example** (An address people may add)
 *
 * ```ts
 * const address = Rows.optional(form, "address")
 *
 * address.exists
 *   ? address.root(h.fieldset).children(
 *     address.title(h.legend).children("Address"),
 *     Input.text(form, "address.city"),
 *     address.remove(h.button).children("Remove")
 *   )
 *   : address.add(h.button).children("Add an address")
 * ```
 */
export declare const optional: Optional;
export {};
