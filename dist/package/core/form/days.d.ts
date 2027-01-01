import { type SchemaAST as AST } from "effect";
/**
 * A text that starts with a day, as `Date` reads it the same everywhere: it takes `2024-1-5` for the local midnight.
 * A day that doesn't exist becomes half a date, which the schema refuses: `Date` turns 31 February into 2 March. Other
 * texts are the schema's.
 */
export declare const dayIn: (text: string) => unknown;
export declare const wholeDays: (ast: AST.AST, value: unknown) => unknown;
