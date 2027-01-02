import { SchemaAST as AST } from "effect";
import { type Kind } from "./read.ts";
type Building = ReadonlyArray<AST.Objects>;
export declare const structOf: ({ isUnion, structs }: Kind, value: unknown) => AST.Objects | undefined;
/** What a default around a union hides: its members stay on the decoded side. */
export declare const hiddenIn: (ast: AST.AST) => ReadonlyArray<AST.AST>;
export declare const isDate: (ast: AST.AST) => boolean;
export declare const fresh: (ast: AST.AST, building?: Building) => unknown;
/** Gives `value` itself back when it lacks nothing. */
export declare const fill: (ast: AST.AST, value: unknown, building?: Building) => unknown;
export declare const start: (ast: AST.AST, initial?: unknown) => unknown;
export declare const put: (ast: AST.AST, draft: unknown, path: string, value: unknown) => unknown;
/** Whether a struct can be taken out. Without its key, one with a decoding default would be saved as that default. */
export declare const canGo: (ast: AST.AST) => boolean;
export declare const isNothing: (value: unknown) => value is "" | null | undefined;
export declare const emptied: (ast: AST.AST, draft: unknown, path: string, isChoice: boolean) => unknown[];
/** A module does it: few forms have a union whose branches say "empty" in different ways. */
export type Choose = (ast: AST.AST, drafts: ReadonlyArray<unknown>, path: string) => unknown;
export declare const empty: (ast: AST.AST, draft: unknown, path: string, isChoice: boolean, choose?: Choose) => unknown;
/** `""`, `null` and `undefined` empty the field. */
export declare const write: (ast: AST.AST, draft: unknown, path: string, value: unknown, choose?: Choose) => unknown;
export {};
