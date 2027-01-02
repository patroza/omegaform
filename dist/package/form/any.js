import { SchemaAST as AST } from "effect";
import { memoize } from "effect/Function";
import { listedIn } from "../core/form/choices.js";
import { isDate } from "../core/form/draft.js";
import { longest } from "../core/form/limits.js";
import { metaOf } from "../core/form/meta.js";
import { endOf, kindOf, placesAt } from "../core/form/read.js";
import { everyWord } from "../core/form/all.js";
import { autocompleteInput, autocompleteMultipleInput } from "../ui/inputs/autocomplete.js";
import { checkboxesInput } from "../ui/inputs/checkboxes.js";
import { multipleInput } from "../ui/inputs/multiple.js";
import { radioInput } from "../ui/inputs/radio.js";
import { selectInput } from "../ui/inputs/select.js";
import { wrapBeside } from "./beside.js";
import { branchesOr, branching, isBranch, isNeeded } from "./branch.js";
import { checkboxKit } from "./checkbox.js";
import { choiceKit, offered } from "./choice.js";
import { dateKit } from "./date.js";
import { passwordKit, textKit } from "./input.js";
import { numberKit } from "./number.js";
import { rangeKit } from "./range.js";
import { around, brings, drawnWhole, metaAt } from "./renderer.js";
import { colorKit, emailKit, searchKit, telKit, textareaKit, urlKit } from "./texts.js";
import { timeKit } from "./time.js";
import { keeps } from "./typed.js";
/** Only under 20, the width browsers already use: a bigger `size` would leave a narrow page. */
const sizeOf = (kind) => {
    const most = longest(kind);
    return most < 20 ? `${most}` : undefined;
};
/** A short text gets a short control. */
const sized = (draw) => (h, field) => draw(h, { ...field, control: (builder) => field.control(builder.attrs({ size: sizeOf(field.kind) })) });
const choosing = (renderer) => (h, field) => {
    const [, , , ...more] = field.more ?? [];
    return choiceKit(renderer).draw(h, { ...field, ...branching(field), more });
};
/** Text also where the schema has something else: the kind was asked for by name, or there is no better one. */
const anyText = ({ draw }) => (h, field) => {
    const [leaf = []] = field.kind?.leaves ?? [];
    const isText = AST.isString(endOf(leaf)) && !leaf.some(isDate);
    return draw(h, isText ? field : { ...field, kind: undefined });
};
const builtins = () => ({
    string: sized(anyText(textKit)),
    unknown: sized(anyText(textKit)),
    email: sized(anyText(emailKit)),
    password: sized(anyText(passwordKit)),
    textarea: anyText(textareaKit),
    tel: sized(anyText(telKit)),
    url: sized(anyText(urlKit)),
    search: sized(anyText(searchKit)),
    color: anyText(colorKit),
    date: dateKit.draw,
    time: timeKit.draw,
    number: numberKit.draw,
    range: rangeKit.draw,
    boolean: checkboxKit.draw,
    radio: choosing(radioInput),
    checkboxes: choosing(checkboxesInput),
    select: choosing(selectInput),
    multiple: choosing(multipleInput),
    autocomplete: choosing(autocompleteInput),
    autocompletemultiple: choosing(autocompleteMultipleInput)
});
/** Text with a format of its own is text, and nobody can write a `Date` itself. */
const dates = { iso: "date", string: "string", Date: "unknown" };
const chosenOf = (kind, meta) => {
    if (meta === undefined) {
        const [row] = kind?.list?.rest ?? [];
        return row !== undefined && kindOf(row).list === undefined && listedIn(kind) !== undefined ? "checkboxes" : "unknown";
    }
    if (meta.type === "string")
        return meta.format === "email" ? "email" : "string";
    if (meta.type === "select")
        return "radio";
    return meta.type === "date" ? dates[meta.encoded] : meta.type;
};
const chosenFor = ({ kind, more }) => {
    // SAFETY: `around` made it.
    const [, meta] = more;
    return chosenOf(kind, meta);
};
/** The kind that draws the field at a path. Text with days in it isn't plain text, so nothing of an app takes it. */
export const chosenAt = (form, model, path) => {
    const [place] = placesAt(form.ast, path, model.draft);
    const meta = metaAt(form, model, path);
    return meta?.type === "date" && meta.encoded !== "iso" ? "unknown" : chosenOf(place && kindOf(place), meta);
};
export const isDrawable = /* @__PURE__ */ (() => memoize((ast) => chosenOf(kindOf(ast), metaOf(ast)) !== "unknown"))();
/** What a post has to say of these kinds, also when an app draws them itself. */
const marks = /* @__PURE__ */ (() => new Map([["password", "secret"], ["time", "time"]]))();
/** The kits of an app: its own renderers, and the built-in ones for every other kind. */
export const kitsFor = (own) => {
    const drawn = new Map(Object.entries(builtins()));
    for (const [kind, renderer] of Object.entries(own))
        drawn.set(kind, drawnWhole(kind, renderer));
    const kitFor = (draw, mark) => ({
        ...(mark && { mark }),
        draw,
        keeps,
        wrap: wrapBeside,
        words: everyWord,
        brings,
        more: around,
        required: isNeeded
    });
    const kits = new Map([...drawn].map(([kind, draw]) => [kind, kitFor(draw, marks.get(kind))]));
    const chosen = kitFor((h, field) => drawn.get(chosenFor(field))(h, field));
    /** `undefined` for a kind nobody registered. */
    return (kind) => kind === undefined ? chosen : kits.get(kind);
};
export { isBranch };
export const asBranch = /* @__PURE__ */ /* @__PURE__ */ (() => memoize((given) => ({
    ...given,
    draw: (h, field) => given.draw(h, { ...field, ...branching(field) }),
    ...(given.more !== undefined && { more: given.more === offered ? branchesOr : given.more }),
    required: given.required ?? isNeeded
})))();
