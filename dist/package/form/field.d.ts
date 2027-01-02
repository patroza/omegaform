import { type At, type Path } from "../core/path.ts";
import type { Holds, Tagged, TagOf } from "../core/shape.ts";
import type { FieldPart, InView } from "./types.ts";
interface Options {
    readonly validateOnBlur?: boolean | undefined;
}
export interface FieldAt<P extends string> {
    <Name extends string, E, T>(form: InView<Name, E, T> & (P extends Path<E> ? [P & Holds<E, P, string>] extends [never] ? {
        readonly "~WrongValueAt": P;
    } : unknown : {
        readonly "~NoSuchField": P;
    })): FieldPart;
}
interface Make {
    <Name extends string, E, T>(form: InView<Name, E, T>): <const P extends Path<E>>(path: P & Holds<E, P, string>, options?: Options) => FieldPart;
    <const P extends string>(path: P, options?: Options): FieldAt<P>;
    <Name extends string, E, T, const P extends Path<E>>(form: InView<Name, E, T>, path: P & Holds<E, P, string>, options?: Options): FieldPart;
}
/**
 * The parts of one text field, for markup that an input can't provide. You draw the label and the errors yourself.
 * Prefer `Input`: a summary of errors can't link to a field drawn with this.
 */
export declare const make: Make;
interface Tag {
    <Name extends string, E, T, const P extends Path<E>>(form: InView<Name, E, T>, path: P & Tagged<E, P>): TagOf<NonNullable<At<E, P>>> | null;
    <Name extends string, E, T>(form: InView<Name, E, T>): TagOf<NonNullable<E>> | null;
}
/** The branch a union is on, or `null` before a choice is made. Without a path, the union the form itself is. */
export declare const tag: Tag;
export {};
