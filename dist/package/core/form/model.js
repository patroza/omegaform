import { Result } from "effect";
import { contains } from "../path.js";
export const begin = (draft, initial) => ({
    draft,
    baseline: draft,
    submitted: false,
    edited: [],
    shown: [],
    busy: false,
    at: initial === undefined ? {} : { from: { "": initial } }
});
export const pathsOf = (found) => [
    ...new Set(found.map(({ path }) => path))
];
export const wrongIn = ({ check }, draft, paths) => paths.length === 0
    ? []
    : Result.match(check(draft), {
        onSuccess: () => [],
        onFailure: (all) => all.filter(({ path }) => paths.includes(path))
    });
/** After an edit. What was wrong and is right now stops showing; new errors wait for the next submit. */
export const changed = (rules, model, next, path) => {
    if (next === model.draft)
        return model;
    const settled = { ...model, draft: next, ...rules.settle?.(rules.ast, model, next, path) };
    return {
        ...settled,
        checked: model.shown.length > 0,
        // Nobody has written in a field that started again with what is around it.
        edited: [...model.edited.filter((one) => !contains(path, one)), path],
        shown: pathsOf(wrongIn(rules, settled.draft, model.shown))
    };
};
export const isEdited = ({ edited }, path) => edited.some((one) => contains(one, path) || (path !== "" && contains(path, one)));
/** The path of a value, from the path of an input: `people.#3.name` has the key of its row. */
const indexed = (path) => path.replaceAll("#", "");
/**
 * Where a path is now. Until a first row comes or goes, a key is an index. With it the module of the rows leaves here
 * how to find them.
 */
export const pathIn = (model, path) => 
// SAFETY: only that module writes here.
(model.at["find"]?.[""] ?? ((_, at) => indexed(at)))(model, path);
