import { choiceWords } from "../core/form/choice-words.js";
import { isLocked } from "./attrs.js";
import { wrapBeside } from "./beside.js";
import { marked } from "./classes.js";
import { callWith } from "./input.js";
const drawCheckbox = (h, { attrs, blur, change, classes, control, value, wrap }) => wrap(control(h.input.key("control").attrs({ ...marked(classes, "check"), type: "checkbox" }))
    // Unticked is an answer too, and "required" says it has to be ticked.
    .attr("aria-required", undefined)
    // HTML ignores `readonly` on a checkbox.
    .disabled(isLocked(attrs))
    .checked(value === true)
    .on("change", ({ checked }) => change(checked))
    .on("blur", blur), { labelBeside: true });
export const checkboxKit = { draw: drawCheckbox, wrap: wrapBeside, words: choiceWords };
/* @__NO_SIDE_EFFECTS__ */
export const checkbox = (...args) => callWith(checkboxKit, args);
