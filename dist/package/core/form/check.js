import { Predicate, Result, Schema } from "effect";
import { child, parentOf } from "../path.js";
import { kindAt } from "./read.js";
const find = (ast, draft, issue, path, around = []) => {
    const issues = [...around, issue];
    if (Predicate.isTagged(issue, "Pointer")) {
        return find(ast, draft, issue.issue, issue.path.reduce((at, key) => child(at, String(key)), path), issues);
    }
    if ("issue" in issue)
        return find(ast, draft, issue.issue, path, issues);
    const isUnion = Predicate.isTagged(issue, "AnyOf");
    // What the schema itself says about a union is about all of it.
    if ("issues" in issue && issue.issues.length > 0 && !(isUnion && issue.ast.annotations?.["message"] !== undefined)) {
        return issue.issues.flatMap((inner) => find(ast, draft, inner, path, isUnion ? [] : issues));
    }
    // A row that isn't there: the list lacks it.
    const isRow = Predicate.isTagged(issue, "MissingKey") && (kindAt(ast, parentOf(path), draft)?.list?.rest.length ?? 0) > 0;
    return [{ path: isRow ? parentOf(path) : path, issues }];
};
export const checkFor = (schema) => {
    const decode = Schema.decodeUnknownResult(schema);
    let last;
    let isOut = false;
    // Every part of a page that shows what is wrong asks about the same draft.
    return (draft, isTaken) => {
        if (last?.[0] !== draft || last === undefined || (isTaken && isOut)) {
            isOut = false;
            const answer = decode(draft, { errors: "all", reportInput: true });
            last = [draft, Result.mapError(answer, ({ issue }) => find(schema.ast, draft, issue, ""))];
        }
        isOut ||= isTaken === true && Result.isSuccess(last[1]);
        return last[1];
    };
};
