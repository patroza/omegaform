import { choiceWords } from "../core/form/choice-words.js";
import { emptied } from "../core/form/draft.js";
import { isRequired, kindAt, placesAt, tagsOf } from "../core/form/read.js";
import { child, parentOf, segments } from "../core/path.js";
import { radioInput } from "../ui/inputs/radio.js";
import { choosing, offered } from "./choice.js";
import { ask, leave, within } from "./form.js";
import { callWith } from "./input.js";
import { toBranch, unions } from "./unions.js";
/** An edit of the choice is one of the whole union. */
const leaveBranch = /* @__PURE__ */ /* @__PURE__ */ (() => within((model, { path }, form) => {
    const { edited } = model;
    if (!edited.includes(parentOf(path)))
        return { model };
    return { model: { ...leave({ ...model, edited: [path] }, { path }, form).model, edited } };
}))();
export const isBranch = (path) => segments(path).at(-1) === "_tag";
/** The schema at `_tag` has only the branch it is on, so the ones to choose from come from around it. */
export const branchesOr = (form, model, path) => {
    if (!isBranch(path))
        return offered(form, model, path);
    const { ast } = form;
    const tags = kindAt(ast, parentOf(path), model.draft)?.structs.flatMap(tagsOf);
    return [emptied(ast, model.draft, path, false)[0], ...new Set(tags)];
};
/** A union needs a choice, or can do without: its `_tag` says nothing about that. */
export const isNeeded = ({ ast }, { draft }, path) => {
    if (!isBranch(path))
        return undefined;
    const [union] = placesAt(ast, parentOf(path), draft);
    return union && isRequired(union);
};
/** Which fields are on the page depends on the branch, so its error shows at once. */
export const branching = ({ path, target }) => isBranch(path)
    ? { change: (value) => ask(toBranch, { path: target, value }), blur: () => ask(leaveBranch, { path: target }) }
    : {};
const draw = /* @__PURE__ */ /* @__PURE__ */ (() => choosing(radioInput))();
const drawBranch = (h, field) => draw(h, { ...field, ...branching(field) });
const branchKit = {
    draw: drawBranch,
    words: choiceWords,
    brings: unions,
    more: branchesOr,
    required: isNeeded,
    at: (path) => child(path, "_tag")
};
/** The choice between the branches of a union, as radio buttons: `branch(form, "pet")`. */
/* @__NO_SIDE_EFFECTS__ */
export const branch = (...args) => callWith(branchKit, args);
