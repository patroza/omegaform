import { type SchemaAST as AST } from "effect";
import { type Model, type Rules } from "./model.ts";
/** Whether `path` is in a row that isn't there. The positions a schema requires are fields: people can fill them in. */
export declare const isNowhere: (ast: AST.AST, draft: unknown, path: string) => boolean;
export declare const addRow: (rules: Rules, model: Model, list: string, value?: unknown) => Model;
/** An optional list left without rows is emptied. */
export declare const removeRow: (rules: Rules, model: Model, list: string, index: number) => Model;
