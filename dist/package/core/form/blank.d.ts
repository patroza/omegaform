import { SchemaAST as AST } from "effect";
import { type Found } from "./check.ts";
import type { Model } from "./model.ts";
/** The lists that lose their blank rows: all of them, or those named, such as `people.phones`. */
export type BlankRows = "all" | ReadonlyArray<string>;
/** Which rows stay in each list that loses some. Lists and rows are named as on the page. */
export type KeptRows = ReadonlyMap<string, ReadonlyArray<number>>;
export interface Filled {
    /** The draft without the rows nobody filled in. */
    readonly draft: unknown;
    readonly kept: KeptRows;
}
export type Fill = (draft: unknown) => Filled;
/** Leaves out the rows of fields nobody filled in. The positions of a tuple always stay. */
export declare const withoutBlank: (root: AST.AST, draft: unknown, lists: BlankRows) => Filled;
export declare const isKept: (kept: KeptRows, path: string) => boolean;
/** The path on the page of one in the draft without the rows left out. */
export declare const onPagePath: (kept: KeptRows, path: string) => string;
/** An error keeps the number its row has on the page, and what it counts are the rows that stay. */
export declare const onPage: ({ draft, kept }: Filled, found: Found) => Found;
/** Takes the rows left out off the page. A list with no rows left is empty on purpose, not one nobody filled in. */
export declare const keepOnly: (model: Model, { draft, kept }: Filled) => Model;
