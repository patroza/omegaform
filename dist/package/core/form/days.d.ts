import { type SchemaAST as AST } from "effect";
/**
 * A text that starts with a day, as `Date` reads it the same everywhere: it takes `2024-1-5` for the local midnight.
 * A day that doesn't exist, or an incomplete ISO date like `2024-02`, becomes half a date, which the schema refuses:
 * `Date` turns 31 February into 2 March and `2024-02` into 1 February. Other texts are the schema's.
 */
export declare const dayIn: (text: string) => unknown;
export declare const wholeDays: (ast: AST.AST, value: unknown) => unknown;
