import { SchemaAST as AST } from "effect";
import type { Model, Rules } from "./model.ts";
export declare const madeUpIn: (root: AST.AST, draft: unknown, isOut: (name: string, ast: AST.AST) => boolean) => ReadonlyArray<string>;
/** What comes back there starts its fields again. */
export declare const remembering: (settle: Rules["settle"]) => Rules["settle"] & {};
export declare const isGiven: ({ at, baseline, draft, ...model }: Model, initial: unknown, path: string) => boolean;
