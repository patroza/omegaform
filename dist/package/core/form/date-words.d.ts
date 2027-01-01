import { type SchemaAST as AST } from "effect";
import { type DatePart, DateParts } from "../date.ts";
import { type Kind } from "./read.ts";
import { type Words } from "./words.ts";
export declare const dateParts: ReadonlyArray<DatePart>;
export declare const isHalfDate: <I>(input: I) => input is I & {
    readonly _tag: "PendingDate";
    readonly parts: {
        readonly day: string;
        readonly month: string;
        readonly year: string;
    };
};
/** A date with a format of its own is its schema's. */
export declare const isIso: (leaf: ReadonlyArray<AST.AST>) => boolean;
export declare const readDay: (value: unknown, { leaves: [leaf] }: Kind) => unknown;
/** What was typed stays while it says the value: `05` isn't rewritten as `5`. */
export declare const shownDate: (value: unknown, typed: unknown) => DateParts;
export declare const dateWords: Words;
