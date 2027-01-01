import type { ESTree } from "@oxlint/plugins";
import { type Node } from "./ast.ts";
/** A function of a module, with what it was given so far: `Input.text(SupplierForm)` has no path yet. */
export interface Part {
    readonly module: string;
    readonly name: string;
    readonly form: Node | undefined;
    readonly path: Node | undefined;
    readonly options: ReadonlyArray<Node>;
    /** The functions of `Form` that changed a form, such as `withSave`. */
    readonly given: ReadonlyArray<string>;
}
export declare const usesModules: (node: Node) => boolean;
export declare const isText: (node: Node) => boolean;
export declare const isForm: (part: Part | undefined) => boolean;
/** What an expression is of the small modules, also through variables. */
export declare const partAt: (node: Node) => Part | undefined;
/** The component `Input.make((h, field) => …)` or `OmegaForm.renderer((h, field) => …)` draws with. */
export declare const isRenderer: (call: ESTree.CallExpression) => boolean;
export declare const inputOptionsIn: (call: ESTree.CallExpression) => Node | undefined;
