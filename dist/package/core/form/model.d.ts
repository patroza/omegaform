import { type SchemaAST as AST } from "effect";
import type { Check, Found } from "./check.ts";
import type { Choose } from "./draft.ts";
export interface Model {
    readonly draft: unknown;
    readonly baseline: unknown;
    readonly submitted: boolean;
    /** Paths changed since the last submit. */
    readonly edited: ReadonlyArray<string>;
    readonly shown: ReadonlyArray<string>;
    /** Whether this very draft was checked. */
    readonly checked?: boolean;
    /** `true` while it saves. A refusal can leave it `"locked"` for a while. */
    readonly busy: boolean | "locked";
    /** What the modules on the page keep about a field, by name and then by path. It moves along when a row goes. */
    readonly at: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
}
export interface Rules {
    readonly ast: AST.AST;
    readonly check: Check<unknown>;
    /** For a union whose branches say "empty" in different ways. */
    readonly choose?: Choose;
    readonly settle?: (ast: AST.AST, model: Model, next: unknown, path: string) => Pick<Model, "at" | "draft">;
}
export type Reads = (draft: unknown) => unknown;
export declare const begin: (draft: unknown, initial?: unknown) => Model;
export declare const pathsOf: (found: ReadonlyArray<Found>) => ReadonlyArray<string>;
export declare const wrongIn: ({ check }: Rules, draft: unknown, paths: ReadonlyArray<string>) => ReadonlyArray<Found>;
/** After an edit. What was wrong and is right now stops showing; new errors wait for the next submit. */
export declare const changed: (rules: Rules, model: Model, next: unknown, path: string) => Model;
export declare const isEdited: ({ edited }: Model, path: string) => boolean;
export type Find = (model: Model, path: string) => string | undefined;
/**
 * Where a path is now. Until a first row comes or goes, a key is an index. With it the module of the rows leaves here
 * how to find them.
 */
export declare const pathIn: Find;
