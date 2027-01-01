import { Schema } from "effect";
import { isValue } from "../core/options.js";
export const OptionProps = /* @__PURE__ */ (() => Schema.Struct({
    value: Schema.declare((value) => isValue(value)),
    key: Schema.String,
    label: Schema.String,
    remove: Schema.String
}))();
export const ChoiceTextsProps = /* @__PURE__ */ (() => Schema.Struct({
    clear: Schema.String,
    noMatch: Schema.String,
    close: Schema.String,
    removed: Schema.String
}))();
/** The values of a control that the browser doesn't send by itself, or an empty one when there are none. */
export const sentWith = (h, attrs, selected) => ["", ...selected].map((value) => h.input.key(`sent-${value}`).attrs({ type: "hidden", name: attrs.name, value }).disabled(attrs.disabled !== undefined));
/** `undefined` when an option stands for empty text, where clearing would choose it again. */
export const clearName = ({ canClear, texts }) => canClear ? texts.clear : undefined;
