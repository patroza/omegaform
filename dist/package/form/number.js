import { Predicate } from "effect";
import { HalfNumber } from "../core/form/half.js";
import { isHalfNumber, numberWords } from "../core/form/number-words.js";
import { finiteIn, formatNumber, parseNumber, stepNumber } from "../core/number.js";
import { get } from "../core/path.js";
import { isLocked, typing } from "./attrs.js";
import { marked } from "./classes.js";
import { within } from "./form.js";
import { callWith } from "./input.js";
import { numericOf } from "./numeric.js";
import { keeps, keptOf, type } from "./typed.js";
const typeNumber = /* @__PURE__ */ /* @__PURE__ */ (() => within((model, { path, text }, form) => {
    const value = text.trim() === "" ? undefined : parseNumber(text) ?? HalfNumber.make({ text });
    return type({ ...model, at: { ...model.at, said: {} } }, { path, typed: text, value }, form);
}))();
/** Worked out from the state here: a control that captured the value would lose the second of two quick clicks. */
const move = /* @__PURE__ */ /* @__PURE__ */ (() => within((model, { by = 0, limits, path, says, to }, form) => {
    const held = get(model.draft, path);
    // A step from unfinished text would replace what was typed.
    const next = isHalfNumber(held) ? undefined : to ?? stepNumber(finiteIn(held), by, limits);
    if (next === undefined || next === held)
        return { model };
    const said = says === undefined ? {} : { [path]: formatNumber(next, says) };
    return type({ ...model, at: { ...model.at, said } }, { path, typed: undefined, value: next }, form);
}))();
// Inline, because the stylesheet is optional.
const hidden = "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap";
const drawNumber = (h, field) => {
    const { ask, attrs, blur, classes, control, target: path, value, wrap } = field;
    const limits = numericOf(field);
    const { decimalSeparator, decrease, increase, integer, largeStep, max, min, step } = limits;
    const isHalf = isHalfNumber(value);
    const current = finiteIn(value);
    const { said, typed } = keptOf(field);
    // What was typed stays while it says the value: `1,50` is not rewritten as `1.5`.
    const shown = isHalf
        ? value.text
        : current === undefined
            ? ""
            : Predicate.isString(typed) && parseNumber(typed) === current ? typed : formatNumber(current, decimalSeparator);
    const onInput = ({ value }) => ask(typeNumber, { path, text: value });
    const keys = new Map([
        ["ArrowUp", { by: step }],
        ["ArrowDown", { by: -step }],
        ["PageUp", { by: largeStep }],
        ["PageDown", { by: -largeStep }],
        ...min === undefined ? [] : [["Home", { to: min }]],
        ...max === undefined ? [] : [["End", { to: max }]]
    ]);
    const button = (sign, label, by) => h.button
        .attrs({
        type: "button",
        tabindex: "-1",
        "aria-label": label,
        "aria-controls": attrs["id"],
        ...marked(classes, "step")
    })
        .disabled(isLocked(attrs))
        .on("click", ask(move, { by, limits, path, says: decimalSeparator }))
        .on("blur", blur)
        .children(sign);
    return wrap(h.div.attrs(marked(classes, "number")).children(button("−", decrease, -step), control(h.input.attrs({
        ...marked(classes, "input", "number-input"),
        type: "text",
        ...typing,
        // Phones show no minus sign on the number keyboards.
        inputmode: min === undefined || min < 0 ? undefined : integer ? "numeric" : "decimal"
    }))
        .value(shown)
        .on("input", onInput)
        .on("change", onInput)
        .on("blur", blur)
        // Only a key that acts returns a message, so every other one keeps its default.
        .on("keydown", ({ alt, composing, ctrl, key, meta, shift }) => {
        const moved = isLocked(attrs) || isHalf || composing || alt || ctrl || meta || shift ? undefined : keys.get(key);
        return moved === undefined ? undefined : ask(move, { ...moved, limits, path });
    }, { preventDefault: true }), button("+", increase, step), 
    // A number the input no longer shows, as after a reset, is taken back so that it can be said again.
    h.span.attrs({ role: "status", style: hidden }).children(said === shown ? shown : "")));
};
export const numberKit = { draw: drawNumber, keeps, words: numberWords };
/* @__NO_SIDE_EFFECTS__ */
export const number = (...args) => callWith(numberKit, args);
