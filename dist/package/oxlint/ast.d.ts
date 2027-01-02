import type { ESTree } from "@oxlint/plugins";
export type Node = ESTree.Node;
export type InlineFunction = ESTree.ArrowFunctionExpression | ESTree.Function;
/** The node itself first, then the rest in source order. */
export declare const descendants: (node: Node) => ReadonlyArray<Node>;
/** Nearest first, `stop` excluded. */
export declare const ancestors: (node: Node, stop?: Node) => ReadonlyArray<Node>;
export declare const isInside: (node: Node, container: Node) => boolean;
export declare const callsIn: (node: Node) => ReadonlyArray<ESTree.CallExpression>;
/** `A.Form(…)` and `Form(…)` → "Form". */
export declare const calledName: ({ callee }: ESTree.CallExpression) => string | undefined;
/** `A.Form(…)` → "A", `Form(…)` → undefined. */
export declare const calledOn: ({ callee }: ESTree.CallExpression) => string | undefined;
/** `form` in `form.a(…).b(…)`. */
export declare const chainStart: (node: Node) => Node;
/** The calls up to this one in its chain, last first: `h.button.key(k).disabled(x)`. */
export declare const chainBefore: (node: Node | undefined) => ReadonlyArray<ESTree.CallExpression>;
/** The calls that follow this one in its chain: `submit(b).children(c).disabled(x)`. */
export declare const chainAfter: (call: ESTree.CallExpression) => ReadonlyArray<ESTree.CallExpression>;
/** The value of `key` in an object literal. */
export declare const property: (node: Node | undefined, key: string) => Node | undefined;
export declare const isUndefined: (node: Node) => boolean;
export declare const isFunction: (node: Node | undefined) => node is InlineFunction;
export declare const programOf: (node: Node) => Node;
/** Local names imported from `effect` or `effect/…`. */
export declare const effectImports: (node: Node) => ReadonlyArray<string>;
/** Whether a call is on Effect's `Match`, also as `M` after `import { Match as M }`. */
export declare const isOnMatch: (call: ESTree.CallExpression) => boolean;
/** What a pattern takes from a value: `{ submit: send }` names a part of it, `parts` and `...rest` hold it whole. */
export interface Taken {
    readonly scope: Node;
    readonly named: ReadonlyArray<{
        readonly key: string;
        readonly local: string;
    }>;
    readonly whole: ReadonlyArray<string>;
}
/** Follows `const { submit } = parts` in the scope too. */
export declare const taken: (pattern: Node | undefined, scope: Node) => Taken;
export declare const localNames: (pattern: Node) => ReadonlyArray<string>;
export declare const reads: (scope: Node, local: string) => ReadonlyArray<Node>;
/** `rows` when the node is the `people` of `people.rows`. */
export declare const memberKey: (node: Node) => string | undefined;
/** Where `key` is read, as `send` or as `parts.submit`. */
export declare const uses: ({ named, scope, whole }: Taken, key: string) => ReadonlyArray<Node>;
/** Whether the value goes somewhere this file doesn't show: `draw(parts)`. */
export declare const givenWhole: ({ scope, whole }: Taken) => boolean;
/** The calls of what `uses` finds. */
export declare const callsOf: (from: Taken, key: string) => ReadonlyArray<ESTree.CallExpression>;
/** The nearest declaration that `node` sees, among the ones `matches` accepts. */
export declare const declarationSeen: (node: Node, matches: (declarator: ESTree.VariableDeclarator) => boolean) => ESTree.VariableDeclarator | undefined;
export declare const blockOf: (node: Node) => Node;
export declare const isInVariable: (node: Node, stop?: Node) => boolean;
/** The functions whose parameters an expression names: two rows called `row` may be of two lists. */
export declare const rowsIn: (expression: Node) => ReadonlyArray<Node | undefined>;
export declare const haveSameItems: (some: ReadonlyArray<Node | undefined>, others: ReadonlyArray<Node | undefined>) => boolean;
