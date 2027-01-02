import type { Wrapper } from "../ui/renderer.ts";
import { type Classes } from "./classes.ts";
import { type Spec } from "./form.ts";
interface Styled {
    readonly form: Spec;
}
/** Gives the parts of a form their classes. A second time, its classes go over the ones before, key by key. */
export declare const withClasses: {
    (classes: Classes): <F extends Styled>(form: F) => F;
    <F extends Styled>(form: F, classes: Classes): F;
};
/**
 * Gives the controls ids of your own, for a link, a test or a script that looks for them. The label, hint and error of
 * a control get the same id with `-label`, `-hint` and `-error`. Two forms on a page need different ids.
 *
 * **Example** (Ids that stay the same)
 *
 * ```ts
 * const ContactForm = Form.make("ContactForm", Contact).pipe(
 *   Form.withMessages(Messages.english),
 *   Form.withIds((path) => `contact-${path}`)
 * )
 * ```
 */
export declare const withIds: {
    (idOf: (path: string) => string): <F extends Styled>(form: F) => F;
    <F extends Styled>(form: F, idOf: (path: string) => string): F;
};
/** Draws the label, hint, error and tip around each control in your own way. */
export declare const withWrapper: {
    (wrapper: Wrapper): <F extends Styled>(form: F) => F;
    <F extends Styled>(form: F, wrapper: Wrapper): F;
};
export {};
