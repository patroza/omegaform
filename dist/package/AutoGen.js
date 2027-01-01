/**
 * A form drawn from its schema. This loads every input, so a small form names its inputs instead.
 *
 * **Example** (All of a form)
 *
 * ```ts
 * SupplierForm(h, {
 *   view: (form) =>
 *     form.root(h.form).children(
 *       AutoGen.fields(form),
 *       Feedback.errors(form),
 *       form.submit(h.button).children("Save"),
 *       Feedback.status(form)
 *     )
 * })
 * ```
 */
export { fields, input, withInputs } from "./form/autogen.js";
