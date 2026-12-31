import { SchemaAST as AST } from "effect";
import type { Check } from "./check.ts";
import { type Kind } from "./read.ts";
export declare const listedIn: (kind: Kind | undefined) => ReadonlyArray<unknown> | undefined;
/** What is wrong inside a list that one control draws is wrong with the list. */
export declare const onTheList: <T>(ast: AST.AST, check: Check<T>, isOne: (path: string) => boolean) => Check<T>;
