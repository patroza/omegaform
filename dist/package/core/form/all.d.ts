import { Result, Schema, type SchemaAST as AST } from "effect";
import type { ValidationIssue } from "../issue.ts";
import { type Found } from "./check.ts";
import type { Words } from "./words.ts";
export declare const every: ReadonlyArray<Words>;
/** Said about a password or a file that a post had, and the page that draws it again doesn't. */
export declare const againTexts: {
    "validation.again": string;
};
export declare const everyWord: Words;
/** The length of a list has two texts: for options, and for rows. */
export declare const wholeIssue: (found: Found, ast: AST.AST, draft: unknown) => ValidationIssue;
/** A form itself never lets such a day in. */
export declare const issuesFor: <T, E>(schema: Schema.Codec<T, E>) => (given: unknown) => Result.Result<T, ReadonlyArray<ValidationIssue>>;
