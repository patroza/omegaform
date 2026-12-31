/** A union whose branches say "empty" in different ways: which one it is, only the rest of the values can tell. */
import { type SchemaAST as AST } from "effect";
import type { Check } from "./check.ts";
import { type Choose } from "./draft.ts";
import type { Rules } from "./model.ts";
export declare const choose: Choose;
/** Says again which fields are empty after an edit: it may have put a union on another branch. */
export declare const settle: Rules["settle"] & {};
/** Where no branch of a union with a `_tag` applied, what is wrong is the tag. */
export declare const tagging: <T>(ast: AST.AST, check: Check<T>) => Check<T>;
