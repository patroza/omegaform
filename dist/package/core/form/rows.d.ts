import { type SchemaAST as AST } from "effect";
import type { Model } from "./model.ts";
interface Keys {
    readonly keys: ReadonlyArray<number>;
    readonly next: number;
    /** Those of the rows the form started from. Without it, a key is the index the row had. */
    readonly from?: ReadonlyArray<number>;
}
export declare const keysOf: ({ at, draft }: Model, list: string) => Keys;
export declare const keep: (model: Model, list: string, keys: Keys) => Model;
export interface Changed {
    readonly around?: string;
    readonly isSame?: (now: unknown, then: unknown) => boolean;
}
/**
 * New keys, never used before, for the rows of each list that isn't the same any more. So nothing a page or a control
 * kept for a row stays with another one.
 */
export declare const rekeyed: (before: Model, after: Model, { around, isSame }?: Changed) => Model;
/** What the modules keep by path, with each path moved, or left out. */
export declare const moveKept: (at: Model["at"], moved: (path: string) => ReadonlyArray<string>) => Model["at"];
export declare const without: (model: Model, list: string, index: number) => Model;
/** The rows around a path, counted from 1: `2.1` for `users.1.phones.0.number`, and nothing outside any list. */
export declare const rowNumbers: (ast: AST.AST, draft: unknown, path: string) => string;
export interface Removed {
    /** The state it was said in. An edit and a submit change these, and then it is old news. */
    readonly draft: unknown;
    readonly shown: ReadonlyArray<string>;
    readonly count: number;
    readonly row: number;
    readonly left: number;
}
export declare const removedIn: ({ at }: Model) => Removed | undefined;
export declare const justRemoved: (model: Model) => Removed | undefined;
export {};
