import type { ESTree } from "@oxlint/plugins";
import { type InlineFunction, type Node } from "./ast.ts";
/** `Field` is what draws a field in another way than an input: `Input.branch`, `Field.make` and `AutoGen.input`. */
type Component = "Input" | "Field" | "AutoGen" | "Errors" | "Status";
export interface Drawing {
    readonly call: ESTree.CallExpression;
    readonly path: Node | undefined;
    /** The nearest first, as those win. */
    readonly options: ReadonlyArray<Node>;
}
/** What `array(…)` and `Rows.make(form, …)` give. */
export interface List {
    readonly call: ESTree.CallExpression;
    readonly path: Node | undefined;
    /** The variable that holds it. */
    readonly name: string | undefined;
    readonly uses: (key: "rows" | "add") => ReadonlyArray<Node>;
    readonly isGivenWhole: boolean;
}
export interface DrawnForm {
    readonly call: ESTree.CallExpression;
    readonly view: InlineFunction;
    /** Calls of a component of this form, in source order, without the ones inside the view of another form. */
    readonly drawn: (component: Component) => ReadonlyArray<Drawing>;
    /** Calls of a part of the view, in source order. */
    readonly part: (name: "root" | "submit") => ReadonlyArray<ESTree.CallExpression>;
    readonly lists: ReadonlyArray<List>;
    /** The inline functions given to a method of `rows`, such as `people.rows.map`. */
    readonly rows: ReadonlyArray<InlineFunction>;
    /** Kept in a variable: the code doesn't say where it is drawn. */
    readonly isKept: (node: Node) => boolean;
    /** Whether it saves, when this file makes it. */
    readonly saves: boolean;
    /** A helper gets `h` or all the parts: it may draw anything. */
    readonly hasUnseenHelper: boolean;
    /** How this form draws them, for the messages. */
    readonly names: {
        readonly errors: string;
        readonly status: string;
    };
}
/** An option of an input or of `AutoGen`, from the nearest place that gives it. */
export declare const optionOf: ({ options }: Drawing, name: string) => Node | undefined;
export declare const attributeOf: (call: ESTree.CallExpression, name: string) => Node | undefined;
/** A rule that looks at each form of the file. */
export declare const formVisitor: (check: (form: DrawnForm) => void) => {
    CallExpression: (call: ESTree.CallExpression) => void;
};
export {};
