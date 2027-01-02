import { SchemaAST as AST } from "effect";
import type { Check } from "./check.ts";
export declare const labelOf: (ast: AST.AST) => string | undefined;
export declare const opened: (ast: AST.AST) => AST.AST;
export declare const unwrapped: (value: unknown) => unknown;
export declare const hides: (ast: AST.AST) => boolean;
/** Whether a secret is anywhere in a value, also where a form has no name for it, such as in a record. */
export declare const hidesAny: (ast: AST.AST) => boolean;
/** Marks what is wrong with a secret, so that no text of ours quotes it. A message of the schema is shown as it is. */
export declare const hiding: <T>(ast: AST.AST, check: Check<T>) => Check<T>;
