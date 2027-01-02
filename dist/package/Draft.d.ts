/**
 * The values of a form while people edit them: plain data, without a page. Every function returns another draft and
 * leaves the given one as it is.
 *
 * **Example** (Editing and checking)
 *
 * ```ts
 * const draft = Draft.make(Supplier, { name: "Ada" })
 *
 * const edited = pipe(draft, Draft.set("name", "Grace"), Draft.addRow("contacts"))
 *
 * Draft.isDirty(edited) // true
 * Draft.check(edited) // the decoded value, or every issue with its path
 * ```
 */
import { Result, type Schema, type Types } from "effect";
import * as Pipeable from "effect/Pipeable";
import { type Model } from "./core/form/model.ts";
import type { ValidationIssue } from "./core/issue.ts";
import * as Path from "./core/path.ts";
import type { Draft as Edited, Initial, Listed, RootDraft } from "./core/shape.ts";
declare const TypeId = "~OmegaForm/Draft";
/** The values of a `T` while people edit them, as an `E`. */
export interface Draft<out T, in out E> extends Pipeable.Pipeable {
    readonly [TypeId]: {
        readonly _E: Types.Invariant<E>;
    };
    readonly schema: Schema.Codec<T, E>;
    readonly state: Model;
}
/** What is wrong at a path, in no language: `Messages.format` says it. The path `""` is the whole form. */
export type Issue = ValidationIssue;
type Row<E, P extends string> = Path.At<E, P> extends infer List ? NonNullable<List> extends ReadonlyArray<infer Item> ? Initial<Item> : never : never;
/** Takes only a draft with a field at `P` that holds a `V`. Otherwise the error says which path it is about. */
type Holding<E, P extends string, V> = P extends Path.Path<E> ? [V] extends [Path.At<E, P> | null | undefined] ? unknown : {
    readonly "~WrongValueAt": P;
} : {
    readonly "~NoSuchField": P;
};
type Listing<E, P extends string> = P extends Path.Path<E> ? [P & Listed<E, P>] extends [never] ? {
    readonly "~NoListAt": P;
} : unknown : {
    readonly "~NoSuchField": P;
};
/**
 * The values a form starts from: `initial`, and what the schema gives the fields it leaves out.
 *
 * @category constructors
 */
export declare const make: <T, E>(schema: Schema.Codec<T, E>, initial?: Initial<E>) => Draft<T, E>;
/**
 * Every value, encoded and not checked. Any field may be missing.
 *
 * @category getters
 */
export declare const values: <T, E>(self: Draft<T, E>) => RootDraft<T, E>;
/**
 * The value at a path, or `undefined` where there is none yet.
 *
 * @category getters
 */
export declare const get: {
    <const P extends string>(path: P): <T, E>(self: Draft<T, E> & Holding<E, P, never>) => Edited<Path.At<E, P>> | undefined;
    <T, E, const P extends string>(self: Draft<T, E> & Holding<NoInfer<E>, P, never>, path: P | Path.Path<NoInfer<E>>): Edited<Path.At<NoInfer<E>, P>> | undefined;
};
/**
 * Writes a value. `null`, `undefined` and `""` empty the field in the way the schema takes: `null`, no key,
 * `undefined` or an empty value. Where the branches of a union say it in different ways, it is one that the schema
 * accepts, also after later edits.
 *
 * @category combinators
 */
export declare const set: {
    <const P extends string, const V>(path: P, value: V): <T, E>(self: Draft<T, E> & Holding<E, P, V>) => Draft<T, E>;
    <T, E, const P extends string, const V>(self: Draft<T, E> & Holding<NoInfer<E>, P, V>, path: P | Path.Path<NoInfer<E>>, value: V): Draft<T, E>;
};
/**
 * Adds a row at the end of a list: the one given, or an empty one.
 *
 * @category combinators
 */
export declare const addRow: {
    <const P extends string>(path: P): <T, E>(self: Draft<T, E> & Listing<E, P>) => Draft<T, E>;
    <T, E, const P extends string>(self: Draft<T, E> & Listing<NoInfer<E>, P>, path: P | Path.Path<NoInfer<E>>, row?: Row<NoInfer<E>, P>): Draft<T, E>;
};
/**
 * Takes out a row, counted from 0. The ones after it move up.
 *
 * @category combinators
 */
export declare const removeRow: {
    <const P extends string>(path: P, index: number): <T, E>(self: Draft<T, E> & Listing<E, P>) => Draft<T, E>;
    <T, E, const P extends string>(self: Draft<T, E> & Listing<NoInfer<E>, P>, path: P | Path.Path<NoInfer<E>>, index: number): Draft<T, E>;
};
/**
 * Whether anything differs from the start.
 *
 * @category getters
 */
export declare const isDirty: <T, E>(self: Draft<T, E>) => boolean;
/**
 * Back to the values it was made with.
 *
 * @category combinators
 */
export declare const reset: <T, E>(self: Draft<T, E>) => Draft<T, E>;
/**
 * Starts again from what the schema gives, without `initial`. To empty one field, `set` it to `undefined`.
 *
 * @category combinators
 */
export declare const clear: <T, E>(self: Draft<T, E>) => Draft<T, E>;
/**
 * Decodes the values with the schema: the decoded value, or everything that is wrong.
 *
 * @category decoding
 */
export declare const check: <T, E>(self: Draft<T, E>) => Result.Result<T, ReadonlyArray<Issue>>;
export {};
