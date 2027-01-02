import type * as Public from "./input-types.ts";
import { type Offered } from "./choice.ts";
import { type Model, type Spec } from "./form.ts";
import { type Field } from "./input.ts";
export declare const isBranch: (path: string) => boolean;
/** The schema at `_tag` has only the branch it is on, so the ones to choose from come from around it. */
export declare const branchesOr: (form: Spec, model: Model, path: string) => Offered;
/** A union needs a choice, or can do without: its `_tag` says nothing about that. */
export declare const isNeeded: ({ ast }: Spec, { draft }: Model, path: string) => boolean | undefined;
/** Which fields are on the page depends on the branch, so its error shows at once. */
export declare const branching: ({ path, target }: Field) => Partial<Pick<Field, "blur" | "change">>;
/** The choice between the branches of a union, as radio buttons: `branch(form, "pet")`. */
export declare const branch: Public.BranchInput;
