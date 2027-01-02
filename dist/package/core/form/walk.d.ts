import { type SchemaAST as AST } from "effect";
import { type Kind } from "./read.ts";
/** Gives `value` itself back when `f` changes nothing. */
export declare const mapLeaves: (ast: AST.AST, value: unknown, f: (value: unknown, kind: Kind) => unknown) => unknown;
