import { type Posted, type PostedEntries, type Read } from "../core/form/posted.ts";
import type { Initial } from "../core/shape.ts";
import type * as Public from "./types.ts";
import { type Spec } from "./form.ts";
export type { Posted, PostedEntries, Read };
/** For a form that works before the page's code has loaded, or without it. `Posted.read` reads what it sends. */
export declare const withPosts: <F extends {
    readonly form: Spec;
}>({ form }: F) => Public.WithProps<F, Public.PostedProps>;
interface Options<E> {
    /** The `initial` the page was drawn with. A field the page doesn't draw keeps its value from here. */
    readonly initial?: Initial<E> | undefined;
}
/**
 * Reads what the browser posts when it submits a form by itself, before the page's code has loaded or without
 * JavaScript. It checks the values as a submit on the page does.
 *
 * `state` draws the form again, with what people typed and the errors: pass it to the form as `from`. In it these are
 * empty: a file, a `Schema.Redacted`, a `Schema.RedactedFromValue`, and what people typed in a password input.
 *
 * Anyone can post any field of the schema, also one the page doesn't draw. Names outside the schema are ignored.
 *
 * @example
 * ```ts
 * const posted = Posted.read(ContactForm, await request.formData())
 * if (posted.ok) {
 *   // Save `posted.value`, then redirect with a 303.
 * } else {
 *   // Draw the page again, with `props: { from: posted.state }` on `ContactForm`.
 * }
 * ```
 */
export declare const read: <Name extends string, T, E>(form: Public.Fields<Name, E, T> & {
    readonly form: Spec;
}, data: PostedEntries, options?: Options<E>) => Read<T>;
