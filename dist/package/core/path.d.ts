import { type Redacted } from "effect";
type Primitive = string | number | boolean | bigint | symbol | null | undefined;
type AnyFunction = (...args: never) => unknown;
type IsAny<T> = 0 extends 1 & T ? true : false;
type IsMethod<T> = IsAny<T> extends true ? false : [NonNullable<T>] extends [never] ? false : NonNullable<T> extends AnyFunction ? true : false;
type HasMethod<T> = true extends {
    [K in keyof T]-?: IsMethod<T[K]>;
}[keyof T] ? true : false;
type Fields<T> = IsAny<T> extends true ? {} : T extends Primitive | AnyFunction | Redacted.Redacted<unknown> ? {} : HasMethod<T> extends true ? {} : {
    [K in keyof T as FieldKey<K>]: T[K];
};
type FieldKey<K> = string extends K ? never : number extends K ? never : K extends string | number ? `${K}` : never;
type Previous = [never, 0, 1, 2, 3, 4, 5];
/** Every dot path into `T`, containers included, up to six segments deep. */
export type Path<T, Depth extends number = 6> = [Depth] extends [0] ? never : T extends ReadonlyArray<unknown> ? RowPath<T, Depth> : T extends unknown ? FieldPath<Fields<T>, Depth> : never;
type RowPath<T extends ReadonlyArray<unknown>, Depth extends number> = {
    [K in Position<T>]: Step<K, T[K], Depth>;
}[Position<T>] | (number extends T["length"] ? Step<`${number}`, Repeated<T>, Depth> : never);
type FieldPath<F, Depth extends number> = {
    [K in keyof F & string]-?: Step<K, F[K], Depth>;
}[keyof F & string];
type Position<T extends ReadonlyArray<unknown>> = Extract<keyof T, `${number}`>;
type Repeated<T extends ReadonlyArray<unknown>> = T extends readonly [unknown, ...infer Rest] ? Repeated<Rest> : T[number];
type Step<Key extends string, Value, Depth extends number> = Key | `${Key}.${Path<Value, Previous[Depth] & number>}`;
/** The value at `P`, as a union over the branches of `T` that have it. */
export type At<T, P extends string> = P extends "" ? T : P extends `${infer Head}.${infer Rest}` ? At<Member<T, Head>, Rest> : Member<T, P>;
type Member<T, Key extends string> = T extends ReadonlyArray<unknown> ? Key extends Position<T> ? T[Key] : Key extends `${infer Row extends number}` ? number extends T["length"] ? T[Row] : never : never : T extends unknown ? Key extends keyof Fields<T> ? Fields<T>[Key] : never : never;
/** The value at `P` in each branch of a union with a `_tag`, one `[value]` per branch. Any other union stays whole. */
export type Each<T, P extends string> = [NonNullable<T>] extends [{
    readonly _tag: unknown;
}] ? T extends unknown ? EachIn<T, P> : never : EachIn<T, P>;
type EachIn<T, P extends string> = P extends `${infer Head}.${infer Rest}` ? Each<Member<T, Head>, Rest> : [Member<T, P>];
export type NoRows<P extends string> = P extends `${infer Head}.${infer Rest}` ? Head extends `${number}` ? NoRows<Rest> : NoRows<Rest> extends "" ? Head : `${Head}.${NoRows<Rest>}` : P extends `${number}` ? "" : P;
type EndsInRow<P extends string> = P extends `${string}.${infer Rest}` ? EndsInRow<Rest> : P extends `${number}` ? true : false;
/** Every path into `E` without row numbers: `people.name`, and not `people.0.name`. */
export type NamedPath<E> = Exclude<NoRows<Path<E>>, "">;
/** The paths `K` stands for: `people.${number}.name` for `people.name`, and `links` alone for a list. */
export type PathAt<E, K extends string> = Path<E> extends infer P ? P extends string ? EndsInRow<P> extends true ? never : NoRows<P> extends K ? P : never : never : never;
/** Whether a path segment addresses a row. */
export declare const isIndex: (segment: string) => boolean;
/** Whether a path segment is the key of a row, `#3`. */
export declare const isRowKey: (segment: string) => boolean;
export declare const segments: (path: string) => ReadonlyArray<string>;
/** `people.0.name` and `people.#3.name` as `people.name`. */
export declare const nameOf: (path: string) => string;
export declare const child: (path: string, name: string) => string;
export declare const parentOf: (path: string) => string;
export declare const contains: (around: string, path: string) => boolean;
/** `path` and everything around it, from the outside: `""`, `people`, `people.0`. */
export declare const around: (path: string) => ReadonlyArray<string>;
export declare const has: (value: unknown, path: string) => boolean;
/** The value at `path`, or `undefined` when a step is missing. `has` tells the two apart. */
export declare const get: (value: unknown, path: string) => unknown;
/** Replaces the value at `path`, creating the containers it needs. A key that isn't a row leaves an array as it is. */
export declare const set: (value: unknown, path: string, next: unknown) => unknown;
/** Takes out a key, or a row with the ones after it moving up. */
export declare const remove: (value: unknown, path: string) => unknown;
export {};
