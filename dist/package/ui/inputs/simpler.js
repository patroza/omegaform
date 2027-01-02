import { AsyncResult } from "effect/reactivity";
import { marked } from "../../form/classes.js";
import { sentWith } from "../options.js";
/** What stands in for a control whose code is on its way, or `simpler`, which works, when it doesn't arrive. */
export const simplerWith = (h, f, selected, simpler) => (result) => AsyncResult.isInitial(result)
    ? h.div(sentWith(h, f.attrs, selected.map(({ key }) => key)), 
    // Locked: the control that takes its place would take the focus away.
    h.select.attrs(marked(f.classes, "input")).attrs(f.attrs).attr("aria-busy", "true").disabled(true).children(h.option(selected.map(({ label }) => label).join(", "))))
    : simpler.render(h, { ...f, wrap: (control) => control });
