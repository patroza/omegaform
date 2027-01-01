/** How often a form started again: a control that keeps what was typed drops it then. */
import { begin } from "./model.js";
import { rekeyed } from "./rows.js";
export const startsIn = ({ at }) => Number(at["starts"]?.[""] ?? 0);
/** What is being saved goes on. */
export const again = (model, draft, origin, changed) => rekeyed(model, {
    ...begin(draft),
    busy: model.busy,
    at: { starts: { "": startsIn(model) + 1 }, origin: origin ?? model.at["origin"] ?? {} }
}, changed);
