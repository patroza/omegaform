import { writeBranch } from "../core/form/branch.js";
import { rekeyed } from "../core/form/rows.js";
import { choose, settle, tagging } from "../core/form/unions.js";
import { contains, get, parentOf } from "../core/path.js";
import { changed, fromSpec, within } from "./form.js";
export const toBranch = /* @__PURE__ */ /* @__PURE__ */ (() => within((model, { path, value }, form) => {
    const union = parentOf(path);
    const next = changed(form, model, writeBranch(form.ast, model.draft, path, value), union);
    // A field that both branches have stays, and so does that somebody wrote in it.
    const kept = model.edited.filter((one) => one !== union && contains(union, one) && get(next.draft, one) === get(model.draft, one));
    if (next === model)
        return { model };
    return { model: rekeyed(model, { ...next, edited: [...next.edited, ...kept] }, { around: union }) };
}))();
export const unions = (form) => ({
    ...form,
    branch: toBranch,
    check: tagging(form.ast, form.check),
    recheck: (inner, ast) => {
        const before = form.recheck?.(inner, ast);
        return { ...before, check: tagging(ast, before?.check ?? inner) };
    },
    choose,
    settle: (ast, model, next, path) => {
        const settled = settle(ast, model, next, path);
        return form.settle?.(ast, { ...model, at: settled.at }, settled.draft, path) ?? settled;
    }
});
/** The input for a branch brings this along. A form needs it for a union without a `_tag`, or without that input. */
export const withUnions = ({ form }) => 
// SAFETY: the form takes and gives the same values.
fromSpec(unions(form));
