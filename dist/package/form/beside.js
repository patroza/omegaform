import { marked } from "./classes.js";
import { lineOf, nameOf, wrap } from "./input.js";
export const wrapBeside = (h, field, control, isBeside) => isBeside
    ? h.div.attrs(marked(field.classes, "field")).children(lineOf(h, field, "hint"), h.div.key("control").attrs(marked(field.classes, "checkbox")).children(control, nameOf(h, field, null)), lineOf(h, field, "error"), lineOf(h, field, "tip"))
    : wrap(h, field, control, isBeside);
