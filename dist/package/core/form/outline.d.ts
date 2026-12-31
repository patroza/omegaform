import { SchemaAST as AST } from "effect";
import type { Model } from "./model.ts";
export interface Selection {
    readonly pick?: ReadonlyArray<string> | undefined;
    readonly omit?: ReadonlyArray<string> | undefined;
}
interface OutlineOptions extends Selection {
    readonly order?: ReadonlyArray<string> | undefined;
    /** The names with a function in `draw`. */
    readonly drawn: ReadonlySet<string>;
    readonly drawable: (ast: AST.AST) => boolean;
}
interface At {
    readonly name: string;
    readonly path: string;
}
export type Block = (At & {
    readonly type: "field";
}) | (At & {
    readonly type: "custom";
}) | (At & {
    readonly type: "undrawn";
})
/** The choice of a branch. `path` ends in `_tag`. The fields of the branch follow as blocks of their own. */
 | (At & {
    readonly type: "tag";
})
/** `blocks` are only its own fields. What it holds comes after it, as siblings. */
 | (At & {
    readonly type: "section";
    readonly optional: boolean;
    readonly blocks: ReadonlyArray<Block>;
})
/** An optional struct that isn't there. */
 | (At & {
    readonly type: "absent";
}) | (At & {
    readonly type: "list";
    readonly rows: ReadonlyArray<OutlineRow>;
});
interface OutlineRow {
    readonly path: string;
    readonly index: number;
    /** The row is a value of its own, such as a link. */
    readonly plain: boolean;
    readonly blocks: ReadonlyArray<Block>;
}
type Blocks = ReadonlyArray<Block>;
/** Whether a field stays off the page. */
export declare const leavesOut: ({ omit, pick }: Selection) => (name: string, ast: AST.AST) => boolean;
export declare const outline: (ast: AST.AST, model: Model, options: OutlineOptions) => Blocks;
export {};
