/** A union whose branches say "empty" in different ways: which one it is, only the rest of the values can tell. */
import { Predicate, Result } from "effect";
import { child, get } from "../path.js";
import { emptied, empty, isNothing } from "./draft.js";
import { answerOf, kindAt, tagsOf } from "./read.js";
/** What is about its kind, and not a check it fails, counts a bit more. */
const costOf = (issue) => {
    if ("issue" in issue)
        return costOf(issue.issue);
    if (!("issues" in issue) || issue.issues.length === 0)
        return Predicate.isTagged(issue, "InvalidValue") ? 1 : 1.001;
    const costs = issue.issues.map(costOf);
    return Predicate.isTagged(issue, "AnyOf") ? Math.min(...costs) : costs.reduce((sum, cost) => sum + cost);
};
const costIn = (ast, draft) => {
    const answer = answerOf(ast, draft);
    return answer === undefined ? Number.NaN : Result.isFailure(answer) ? costOf(answer.failure.issue) : 0;
};
export const choose = (ast, drafts) => {
    const costs = drafts.map((draft) => costIn(ast, draft));
    return drafts[costs.indexOf(Math.min(...costs))] ?? drafts[0];
};
const isChoice = (draft, path) => get(draft, path) === "";
/** Says again which fields are empty after an edit: it may have put a union on another branch. */
export const settle = (ast, { at }, next, path) => {
    const unclear = [...new Set([...Object.keys(at["unclear"] ?? {}), path])].filter((path) => isNothing(get(next, path)) && emptied(ast, next, path, isChoice(next, path)).length > 1);
    return {
        draft: unclear.reduce((made, path) => empty(ast, made, path, isChoice(made, path), choose), next),
        at: { ...at, unclear: Object.fromEntries(unclear.map((path) => [path, true])) }
    };
};
/** Where no branch of a union with a `_tag` applied, what is wrong is the tag. */
export const tagging = (ast, check) => (draft, isTaken) => Result.mapError(check(draft, isTaken), (all) => all.map((found) => {
    const kind = Predicate.isTagged(found.issues.at(-1), "AnyOf") ? kindAt(ast, found.path, draft) : undefined;
    const isTag = kind?.isUnion === true && kind.leaves.length === 0
        && kind.structs.flatMap(tagsOf).length > 0;
    return isTag ? { ...found, path: child(found.path, "_tag") } : found;
}));
