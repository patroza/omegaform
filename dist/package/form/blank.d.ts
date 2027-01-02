import { type BlankRows } from "../core/form/blank.ts";
import { type Spec } from "./form.ts";
interface Listed {
    readonly form: Spec;
}
/** Leaves out the rows nobody filled in: those of every list, or of the ones you name, such as `people.phones`. */
export declare const withoutUnfilledRows: {
    (lists?: BlankRows): <F extends Listed>(form: F) => F;
    <F extends Listed>(form: F, lists?: BlankRows): F;
};
export {};
