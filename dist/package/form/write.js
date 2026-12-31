import { isNowhere } from "../core/form/row-edits.js";
import { ask, change, within } from "./form.js";
/** `byPage`, so that a form doesn't take it for somebody who is writing. */
const byPage = true;
const put = /* @__PURE__ */ /* @__PURE__ */ (() => within((model, edit, form) => isNowhere(form.ast, model.draft, edit.path) ? { model } : change(model, edit, form)))();
export const writing = (path, value) => ask(put, { path, value, byPage });
/**
 * The message that writes a field from another component, which is drawn in the view of the form. It counts as an edit.
 * The `path` of a row goes on leading to that row when others go.
 *
 * **Example** (A button that fills in a city)
 *
 * ```ts
 * update: ($) => $.send(AddressForm, Form.write(AddressForm, "city", "Roma"))
 * ```
 */
// `P extends Path<E>` would stop TypeScript on a 1000-field schema (TS2589).
export const write = (_form, path, value) => writing(path, value);
