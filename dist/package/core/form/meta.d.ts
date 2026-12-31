import { SchemaAST as AST } from "effect";
import type { FieldMeta } from "../meta.ts";
import { type Kind } from "./read.ts";
export declare const metaOf: (ast: AST.AST) => FieldMeta | undefined;
export declare const nullableOf: ({ nothing }: Kind) => FieldMeta["nullable"];
export declare const leafOf: (ast: AST.AST) => FieldMeta;
