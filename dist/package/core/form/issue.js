import { Predicate, SchemaAST as AST } from "effect";
import { get } from "../path.js";
import { isErrorKey } from "../trans.js";
import { kindAt } from "./read.js";
import { lengthIn, say } from "./words.js";
/** The issues that only lead to one inside say nothing. */
const annotationsOf = (issue) => "filter" in issue
    ? issue.filter.annotations
    : "issue" in issue || Predicate.isTagged(issue, "Composite")
        ? undefined
        : get(issue, "annotations") ?? get(issue, "ast.annotations");
/** The text a filter returns has its `key` on the filter. */
const written = (issues) => {
    let around;
    for (const issue of issues) {
        const own = annotationsOf(issue);
        if ("filter" in issue)
            around = own;
        const message = get(own, issue._tag.endsWith("Key") ? `message${issue._tag}` : "message");
        if (!Predicate.isString(message))
            continue;
        const from = Predicate.isTagged(issue, "InvalidValue") && get(own, "key") === undefined ? around : own;
        const key = get(from, "key");
        // SAFETY: who writes a key of its own gives the params its text takes.
        return Predicate.isString(key) && isErrorKey(key) ? { message, key, params: get(from, "params") } : { message };
    }
    return undefined;
};
const lengthText = (facts) => {
    const length = lengthIn(facts);
    if (length === undefined)
        return undefined;
    if (!length.isLow)
        return say("validation.string.maxLength", { maxLength: length.most });
    return length.least === 1
        ? say("validation.empty")
        : say("validation.string.minLength", { minLength: length.least });
};
const otherwise = ({ last }) => {
    const isEmpty = last === undefined || Predicate.isTagged(last, "MissingKey")
        || (Predicate.isTagged(last, "InvalidType") && (last.input === undefined || AST.isString(last.ast)));
    return say(isEmpty ? "validation.empty" : "validation.not_a_valid");
};
export const issueOf = ({ held, isSecret, issues, path, said }, ast, draft, read) => {
    const facts = {
        last: issues.at(-1),
        filter: issues.find((issue) => "filter" in issue),
        held: held ?? get(draft, path),
        isSecret,
        // An error on the tag of a union is about the union.
        kind: kindAt(ast, path.replace(/\.?_tag$/, ""), draft)
    };
    return said ?? written(issues) ?? read?.(facts) ?? lengthText(facts) ?? otherwise(facts);
};
