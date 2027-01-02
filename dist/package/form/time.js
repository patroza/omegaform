/** A time as people write it, such as `2.30pm`. The value is `14:30`. */
import { Predicate } from "effect";
import { HalfTime, withoutHalf } from "../core/form/half.js";
import { isHalfTime, timeWords } from "../core/form/time-words.js";
import { parseTime } from "../core/time.js";
import { marked } from "./classes.js";
import { leave, within } from "./form.js";
import { typing } from "./attrs.js";
import { callWith } from "./input.js";
import { keeps, keptOf, type } from "./typed.js";
const left = /* @__PURE__ */ /* @__PURE__ */ (() => within((model, { isChecked, path }, form) => {
    const { model: next } = isChecked ? leave(model, { path }, form) : { model };
    return { model: { ...next, at: { ...next.at, left: { [path]: true } } } };
}))();
const typeTime = /* @__PURE__ */ /* @__PURE__ */ (() => within((model, edit, form) => type({ ...model, at: { ...model.at, left: {} } }, edit, form)))();
const drawTime = (h, field) => {
    const { ask, classes, control, given, target: path, value, wrap } = field;
    const { isLeft, typed: text } = keptOf(field);
    const held = Predicate.isString(value) ? value : "";
    // What was typed stays while it says the value: `2` is not rewritten as `02:00`.
    const typed = Predicate.isString(text) && parseTime(text) === held ? text : undefined;
    const read = (text) => text.trim() === "" ? undefined : parseTime(text) ?? HalfTime.make({ text });
    const onInput = ({ value }) => ask(typeTime, { path, typed: value, value: read(value) });
    return wrap(h.div(control(h.input.attrs({ ...marked(classes, "input"), type: "text", ...typing }))
        .value(isHalfTime(value) ? value.text : typed ?? held)
        .on("input", onInput)
        .on("change", onInput)
        .on("blur", ask(left, { path, isChecked: given.validateOnBlur === true })), 
    // Always on the page: screen readers announce what changes in an element already there.
    h.span.attrs({ role: "status", ...marked(classes, "time") })
        .children(isLeft && typed !== undefined && typed.trim() !== held ? held : "")));
};
const times = (form) => ({ ...form, values: withoutHalf });
export const timeKit = { draw: drawTime, keeps, words: timeWords, brings: times, mark: "time" };
/* @__NO_SIDE_EFFECTS__ */
export const time = (...args) => callWith(timeKit, args);
