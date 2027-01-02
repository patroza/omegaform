import { SchemaAST as AST } from "effect";
import { memoize } from "effect/Function";
import { everyWord } from "../core/form/all.js";
import { isHalfDate } from "../core/form/date-words.js";
import { HalfDate, HalfNumber, HalfTime } from "../core/form/half.js";
import { metaOf, nullableOf } from "../core/form/meta.js";
import { isHalfNumber } from "../core/form/number-words.js";
import { endOf, isRequired, kindOf, placesAt } from "../core/form/read.js";
import { startsIn } from "../core/form/starts.js";
import { isHalfTime } from "../core/form/time-words.js";
import { parentOf } from "../core/path.js";
import { wrapBeside } from "./beside.js";
import { branchesOr, branching, isBranch, isNeeded } from "./branch.js";
import { choicesOf, drawnBy, items } from "./choice.js";
import { days } from "./date.js";
import { callWith } from "./input.js";
import { numericOf } from "./numeric.js";
import { leavingFirst } from "./press.js";
import { unions } from "./unions.js";
const datesOf = ({ text }) => ({
    day: text("form.day") ?? "day",
    month: text("form.month") ?? "month",
    year: text("form.year") ?? "year"
});
const isNumeric = ({ kind }) => kind?.leaves.slice(0, 1).some((leaf) => AST.isNumber(endOf(leaf))) === true;
/** About a choice of branch, that is what the union around it says. */
export const metaAt = (form, model, path) => {
    const [place] = placesAt(form.ast, path, model.draft);
    const meta = place && metaOf(place);
    if (meta?.type !== "select")
        return meta;
    // SAFETY: they are the tags or the literals of the schema.
    const [, ...options] = branchesOr(form, model, path);
    if (!isBranch(path))
        return { ...meta, options };
    const [union] = placesAt(form.ast, parentOf(path), model.draft);
    return union && { ...meta, options, required: isRequired(union), nullable: nullableOf(kindOf(union)) };
};
/** What a control needs that keeps its own text, such as when to drop it, and the metadata of its field. */
export const around = (form, model, path, found) => {
    const errors = found
        .filter((one) => one.path === path)
        .flatMap((issue) => form.say?.(issue, model, form, everyWord) ?? []);
    return [startsIn(model), metaAt(form, model, path), errors, ...branchesOr(form, model, path)];
};
export const drawnWhole = (kindName, renderer) => {
    const draw = drawnBy(renderer);
    return (h, given) => {
        const field = { ...given, ...branching(given) };
        const { attrs, change, id, more, says, value } = field;
        // SAFETY: `around` made it.
        const [start, meta, errors, ...choices] = more;
        const { options, ...choice } = choicesOf({ ...field, more: choices });
        const pending = (isHalfNumber(value) && isNumeric(field)) || isHalfTime(value) ? value : undefined;
        const all = {
            ...field,
            kind: kindName,
            hint: says.hint,
            tip: says.tip,
            errors,
            hintId: `${id}-hint`,
            tipId: `${id}-tip`,
            errorId: `${id}-error`,
            saving: field.busy === true,
            locked: field.busy === "locked",
            meta,
            start,
            attrs,
            value: pending === undefined && !isHalfDate(value) ? value : undefined,
            pendingText: pending?.text,
            pendingNumber: (text) => change(HalfNumber.make({ text })),
            pendingTime: (text) => change(HalfTime.make({ text })),
            pendingParts: isHalfDate(value) ? value.parts : undefined,
            pendingDate: (parts) => change(HalfDate.make({ parts })),
            dateLabels: datesOf(field),
            numeric: isNumeric(field) ? numericOf(field) : undefined,
            ...choice,
            // What is held is one more option, and no option where there are none.
            options: choices.length > 1 || "options" in field.given ? options : []
        };
        // SAFETY: `drawnBy` hands all of it to the renderer, whose type says what is there.
        return draw(h, all);
    };
};
export const brings = (form, from, page) => leavingFirst(days(unions(items(form, from, page))));
const ownKit = /* @__PURE__ */ (() => memoize((renderer) => ({
    draw: drawnWhole("own", renderer),
    wrap: wrapBeside,
    words: everyWord,
    brings,
    more: around,
    required: isNeeded
})))();
/**
 * An input of your own, which edits a `V`: the encoded value of the field.
 *
 * **Example** (Text in capitals)
 *
 * ```ts
 * const code = Input.make<string>((h, field) =>
 *   field.wrap(
 *     field.control(h.input)
 *       .value(field.value ?? "")
 *       .on("input", ({ value }) => field.change(value.toUpperCase()))
 *       .on("blur", field.blur())
 *   )
 * )
 *
 * code(form, "voucher")
 * ```
 *
 * @category constructors
 */
/* @__NO_SIDE_EFFECTS__ */
export const make = (render) => {
    const renderer = { render };
    return (...args) => callWith(ownKit(renderer), args);
};
