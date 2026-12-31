import { numberWords } from "../core/form/number-words.js";
import { finiteIn, formatNumber } from "../core/number.js";
import { isLocked } from "./attrs.js";
import { marked } from "./classes.js";
import { callWith } from "./input.js";
import { numericOf } from "./numeric.js";
const attribute = (value) => value === undefined ? undefined : formatNumber(value, ".");
const drawRange = (h, field) => {
    const { decimalSeparator, max, min, step } = numericOf(field);
    const current = finiteIn(field.value);
    return field.wrap(h.div.attrs(marked(field.classes, "range")).children(
    // The limits come before the value: the browser clamps a value to those it has at that moment.
    field.control(h.input.attrs({
        ...marked(field.classes, "slider"),
        type: "range",
        min: attribute(min),
        max: attribute(max),
        step: attribute(step)
    }))
        // A slider takes no `aria-required`, which `control` sets.
        .attrs({ "aria-required": undefined })
        // HTML ignores `readonly` on a slider; `disabled` stops it, and the draft still submits the value.
        .disabled(isLocked(field.attrs))
        .value(attribute(current) ?? "")
        .on("input", ({ value }) => field.change(Number(value)))
        .on("blur", field.blur), 
    // The slider already says its value to screen readers.
    h.span.attrs({ ...marked(field.classes, "range-value"), "aria-hidden": "true" }).children(current === undefined ? "" : formatNumber(current, decimalSeparator))));
};
export const rangeKit = { draw: drawRange, words: numberWords };
/* @__NO_SIDE_EFFECTS__ */
export const range = (...args) => callWith(rangeKit, args);
