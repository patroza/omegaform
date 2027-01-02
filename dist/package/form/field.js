import { Predicate } from "effect";
import { isRequired, kindAt, kindOf, placesAt, tagsOf } from "../core/form/read.js";
import { child, get } from "../core/path.js";
import { ask, change, leave, pathIn } from "./form.js";
import { labelOf } from "./input.js";
import { partsAt } from "./parts-at.js";
const partsOf = ({ form, found, model, page }, given, { validateOnBlur } = {}) => {
    const path = pathIn(model, given) ?? given;
    const [place] = placesAt(form.ast, path, model.draft);
    const held = get(model.draft, path);
    const value = Predicate.isString(held) ? held : "";
    const errors = found.filter((one) => one.path === path).map((one) => form.say?.(one, model, form) ?? "");
    const required = place !== undefined && isRequired(place);
    const [id, errorId] = [form.idOf?.(path) ?? page.id("field", given), page.id("error", given)];
    const isWrong = errors.length > 0;
    const onInput = ({ value }) => ask(change, { path: given, value });
    return {
        value,
        label: labelOf(form, path, place && kindOf(place)),
        required,
        errors,
        id,
        errorId,
        input: page.part("input", (b) => b.attrs({
            id,
            name: path,
            type: "text",
            "aria-required": required ? "true" : undefined,
            "aria-invalid": isWrong ? "true" : undefined,
            "aria-describedby": isWrong ? errorId : undefined
        })
            .disabled(model.busy !== false)
            .value(value)
            .on("input", onInput)
            .on("change", onInput)
            .on("blur", () => validateOnBlur === true ? ask(leave, { path: given }) : undefined))
    };
};
/**
 * The parts of one text field, for markup that an input can't provide. You draw the label and the errors yourself.
 * Prefer `Input`: a summary of errors can't link to a field drawn with this.
 */
/* @__NO_SIDE_EFFECTS__ */
export const make = (...args) => partsAt(partsOf, args);
const tagAt = ({ form, model }, given = "") => {
    const path = pathIn(model, given);
    if (path === undefined)
        return null;
    const held = get(model.draft, child(path, "_tag"));
    const isKnown = kindAt(form.ast, path, model.draft)?.structs.flatMap(tagsOf).some((known) => known === held);
    return isKnown === true ? { _tag: held } : null;
};
/** The branch a union is on, or `null` before a choice is made. Without a path, the union the form itself is. */
// SAFETY: it returns one of the tags the schema gives the union at `path`.
export const tag = tagAt;
