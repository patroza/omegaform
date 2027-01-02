import { SchemaAST as AST } from "effect";
/** Whether what a path holds was written in a field of text. */
type WasText = (path: string) => boolean;
/** The fields `value` lacks don't count. */
export declare const holds: (ast: AST.AST, value: unknown, path: string, wasText: WasText) => boolean;
export declare const writeBranch: (ast: AST.AST, before: unknown, path: string, value: unknown) => unknown;
export {};
