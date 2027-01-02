import { SchemaAST as AST } from "effect";
import type { Found } from "./check.ts";
import { type Said, type Words } from "./words.ts";
export declare const issueOf: ({ held, isSecret, issues, path, said }: Found, ast: AST.AST, draft: unknown, read?: Words["read"]) => Said;
