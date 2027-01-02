import type { ESTree } from "@oxlint/plugins";
import { type InlineFunction, type Node } from "./ast.ts";
/**
 * The names read from a parameter, `({ label }) => label` or `(f) => f.label`. `undefined` when it is given whole to
 * something else.
 */
export declare const namesUsed: (fn: InlineFunction, index: number) => ReadonlySet<string> | undefined;
/** Where a parameter is read. */
export declare const parameterReads: (fn: InlineFunction, index: number) => ReadonlyArray<Node>;
/**
 * The wrapper written inline in `Form.withWrapper`, `init` or `extend`. Other libraries have an `extend` too, so there
 * only a function with the three parameters of a wrapper counts.
 */
export declare const wrapperIn: (call: ESTree.CallExpression) => InlineFunction | undefined;
export declare const inBackticks: (names: ReadonlyArray<string>) => ReadonlyArray<string>;
