import { emailWords } from "../core/form/email-words.js";
import { typing } from "./attrs.js";
import { marked } from "./classes.js";
import { callWith, drawText, typed } from "./input.js";
const drawEmail = /* @__PURE__ */ /* @__PURE__ */ (() => drawText("email", { ...typing, autocomplete: "email" }))();
const drawTel = /* @__PURE__ */ /* @__PURE__ */ (() => drawText("tel", { ...typing, autocomplete: "tel" }))();
const drawUrl = /* @__PURE__ */ /* @__PURE__ */ (() => drawText("url", { ...typing, autocomplete: "url" }))();
const drawSearch = /* @__PURE__ */ /* @__PURE__ */ (() => drawText("search", typing))();
const drawColor = /* @__PURE__ */ /* @__PURE__ */ (() => drawText("color", { size: undefined }))();
const drawTextarea = (h, field) => {
    const { onInput, text } = typed(field);
    return field.wrap(field.control(h.textarea.attrs({ ...marked(field.classes, "input"), ...typing }))
        .value(text)
        .on("input", onInput)
        .on("change", onInput)
        .on("blur", field.blur));
};
export const emailKit = { draw: drawEmail, words: emailWords };
export const telKit = { draw: drawTel };
export const urlKit = { draw: drawUrl };
export const searchKit = { draw: drawSearch };
export const colorKit = { draw: drawColor };
export const textareaKit = { draw: drawTextarea };
/* @__NO_SIDE_EFFECTS__ */
export const email = (...args) => callWith(emailKit, args);
/* @__NO_SIDE_EFFECTS__ */
export const tel = (...args) => callWith(telKit, args);
/* @__NO_SIDE_EFFECTS__ */
export const url = (...args) => callWith(urlKit, args);
/* @__NO_SIDE_EFFECTS__ */
export const search = (...args) => callWith(searchKit, args);
/** A color, as `#rrggbb`. */
/* @__NO_SIDE_EFFECTS__ */
export const color = (...args) => callWith(colorKit, args);
/* @__NO_SIDE_EFFECTS__ */
export const textarea = (...args) => callWith(textareaKit, args);
