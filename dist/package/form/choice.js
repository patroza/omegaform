import { memoize } from "effect/Function";
import { choiceWords } from "../core/form/choice-words.js";
import { listedIn, moveOnList, onTheList } from "../core/form/choices.js";
import { emptied } from "../core/form/draft.js";
import { kindOf, placesAt } from "../core/form/read.js";
import { optionsFor, textsFor } from "../core/options.js";
import { segments } from "../core/path.js";
import { pathIn, stop } from "./form.js";
import { callWith } from "./input.js";
export const drawnBy = ({ render }) => (h, field) => {
    const all = { labelId: `${field.id}-label`, clear: () => field.change(undefined), ...field };
    // SAFETY: a renderer hands the messages of its field back, and the form reads only those.
    return render(h, all);
};
export const choicesOf = ({ given, label, more, text, value }) => {
    // SAFETY: `offered` made it.
    const [empty, ...values] = more;
    return {
        // SAFETY: the types of these inputs take `options`.
        options: optionsFor(values, given.options, value, text) ?? [],
        texts: textsFor(label, text),
        canClear: value !== "" || empty !== ""
    };
};
export const choosing = (renderer) => {
    const draw = drawnBy(renderer);
    return (h, field) => draw(h, { ...field, ...choicesOf(field) });
};
export const items = (form, _, { model, parts }) => {
    const isOne = (current) => (list) => list !== "" && parts.some(({ path }) => (current === undefined ? path : pathIn(current, path)) === list);
    return {
        ...form,
        check: onTheList(form.ast, form.check, isOne(model)),
        found: (current, spec) => form.found(current, spec).map(moveOnList(form.ast, current.draft, isOne(current)))
    };
};
/** A field of a union may be in several of its branches. */
export const offered = (form, { draft }, path) => {
    if (segments(path).at(-1) === "_tag")
        stop(form, `"${path}" is the choice of a union. Use Input.branch`);
    const values = placesAt(form.ast, path, draft).flatMap((place) => listedIn(kindOf(place)) ?? []);
    return [emptied(form.ast, draft, path, false)[0], ...new Set(values)];
};
export const choiceKit = /* @__PURE__ */ (() => memoize((renderer) => ({
    draw: choosing(renderer),
    words: choiceWords,
    brings: items,
    more: offered
})))();
export const choiceWith = (renderer, args, kitFor = choiceKit) => {
    const kit = kitFor(renderer);
    // SAFETY: `AutoGen.withInputs` passes `adjust` on options when drawing a union branch.
    const adjust = args[2]?.adjust;
    return callWith(adjust ? adjust(kit) : kit, args);
};
