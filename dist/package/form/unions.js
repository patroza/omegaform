import { choose, settle, tagging } from "../core/form/unions.js";
import { fromSpec } from "./form.js";
export const unions = (form) => ({
    ...form,
    check: tagging(form.ast, form.check),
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
