import { start } from "../core/form/draft.js";
import { again } from "../core/form/starts.js";
import { ask } from "./form.js";
export const toStart = (model) => ({ model: again(model, model.baseline) });
export const toEmpty = (model, _, { ast }) => ({ model: again(model, start(ast), { "": "empty" }) });
const button = (step) => 
// SAFETY: the view of every form has it.
(({ page }) => page.part("button", (b) => b.attr("type", "button").on("click", ask(step, undefined))));
/** The button that brings back the values the form started from, or last saved. */
export const reset = /* @__PURE__ */ /* @__PURE__ */ (() => button(toStart))();
/** The button that empties the form. */
export const clear = /* @__PURE__ */ /* @__PURE__ */ (() => button(toEmpty))();
