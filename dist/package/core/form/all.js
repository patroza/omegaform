import { Result, Schema } from "effect";
import { checkFor } from "./check.js";
import { choiceWords } from "./choice-words.js";
import { dateWords, readDay } from "./date-words.js";
import { emailWords } from "./email-words.js";
import { issueOf } from "./issue.js";
import { numberWords } from "./number-words.js";
import { rowsWords } from "./rows-words.js";
import { hiding, opened, unwrapped } from "./secrets.js";
import { mapLeaves } from "./walk.js";
import { timeWords } from "./time-words.js";
import { tagging } from "./unions.js";
// `rowsWords` last: a list of options says something else about its length.
export const every = [emailWords, dateWords, timeWords, numberWords, choiceWords, rowsWords];
/** Said about a password or a file that a post had, and the page that draws it again doesn't. */
export const againTexts = { "validation.again": "Enter it again" };
export const everyWord = {
    read: (facts) => every.slice(0, -1).reduce((said, { read }) => said ?? read(facts), undefined),
    texts: {}
};
/** The length of a list has two texts: for options, and for rows. */
export const wholeIssue = (found, ast, draft) => {
    const said = issueOf(found, ast, draft, everyWord.read);
    const rows = issueOf(found, ast, draft, rowsWords.read);
    // SAFETY: a key of our own never has a message, and one of the schema has `.errors.` in it.
    const issue = { path: found.path, ...said };
    if ("message" in issue || "message" in rows || !rows.key.startsWith("validation.rows"))
        return issue;
    // SAFETY: only `rowsWords` has these keys.
    return { ...issue, rows };
};
/** A form itself never lets such a day in. */
export const issuesFor = (schema) => {
    const ast = opened(schema.ast);
    const check = hiding(ast, tagging(ast, checkFor(Schema.make(ast))));
    return (given) => {
        const draft = mapLeaves(ast, unwrapped(given), readDay);
        return Result.mapError(check(draft), (all) => all.map((found) => wholeIssue(found, ast, draft)));
    };
};
