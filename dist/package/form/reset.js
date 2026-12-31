import { start } from "../core/form/draft.js";
import { again } from "../core/form/starts.js";
import { ask } from "./form.js";
/** The lock of a refusal ends with what was refused. */
const fresh = (model, draft, origin) => ({
    ...again(model, draft, origin),
    busy: model.busy === true
});
export const toStart = (model) => ({ model: fresh(model, model.baseline) });
export const restart = (model, value, form) => ({ ...toStart(model, value, form), run: form.onStart });
export const toEmpty = (model, _, { ast, onStart }) => ({
    model: fresh(model, start(ast), { "": "empty" }),
    run: onStart
});
const button = (step) => 
// SAFETY: the view of every form has it.
(({ page }) => page.part("button", (b) => b.attr("type", "button").on("click", ask(step, undefined))));
/** The button that brings back the values the form started from, or last saved. */
export const reset = /* @__PURE__ */ /* @__PURE__ */ (() => button(restart))();
/** The button that empties the form. */
export const clear = /* @__PURE__ */ /* @__PURE__ */ (() => button(toEmpty))();
