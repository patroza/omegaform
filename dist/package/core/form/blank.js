import { Equal, Predicate, Result, Schema, SchemaAST as AST } from "effect";
import { memoize } from "effect/Function";
import { child, get, nameOf, remove, segments, set } from "../path.js";
import { checkFor } from "./check.js";
import { empty, start } from "./draft.js";
import { endOf, isMixed, kindOf, placesAt, valuesOf } from "./read.js";
import { without } from "./rows.js";
import { choose } from "./unions.js";
const inside = (ast, name, value) => placesAt(ast, name, value)[0];
const hasFields = ({ leaves, structs }) => structs.length > 0 && leaves.length === 0;
/** An empty text can be one of the choices. */
const isChoice = (kind) => valuesOf(kind).length > 0 && !kind.leaves.some((leaf) => AST.isString(endOf(leaf)));
/** Whether `value` is empty, or still what the form started from. */
const isUntouched = (ast, value, from) => {
    if (value === undefined || value === null || Equal.equals(value, from))
        return true;
    const kind = ast && kindOf(ast);
    if (Array.isArray(value)) {
        return value.every((item, index) => {
            const row = ast && inside(ast, String(index), value);
            return row !== undefined && hasFields(kindOf(row)) ? isUntouchedRow(row, item) : isUntouched(row, item);
        });
    }
    if (Predicate.isObject(value)) {
        // Any other object is a value of its own, such as a file or a number half typed.
        if (ast === undefined || kind === undefined || !hasFields(kind))
            return false;
        const fields = Predicate.isObject(from) ? from : start(ast, {});
        return Object.entries(value).every(([name, field]) => isUntouched(inside(ast, name, value), field, get(fields, name)));
    }
    return value === "" && (kind === undefined || !isChoice(kind));
};
/** Compared with what adding a row gives now: a default can change, or be made anew each time. */
const isUntouchedRow = (ast, row) => isUntouched(ast, row, start(ast));
const holdsValue = (ast, value) => Array.isArray(value) || (Predicate.isObject(value) && ast !== undefined && hasFields(kindOf(ast)))
    ? Object.entries(value).some(([name, held]) => holdsValue(ast && inside(ast, name, value), held))
    : value !== undefined && value !== null && value !== "";
const checkOf = /* @__PURE__ */ (() => memoize((ast) => checkFor(Schema.make(ast))))();
const cleared = (ast, draft, path) => empty(ast, draft, path, false, choose);
/** Leaves out the rows of fields nobody filled in. The positions of a tuple always stay. */
export const withoutBlank = (root, draft, lists) => {
    const visit = (ast, value, path) => {
        if (!Predicate.isObjectOrArray(value))
            return { value, rows: [] };
        const fields = Object.entries(value).flatMap(([name, field]) => {
            const at = inside(ast, name, value);
            return at === undefined ? [] : [{ name, field, at, ...visit(at, field, child(path, name)) }];
        });
        const filled = fields.reduce((left, { isEmptied, name, value }) => isEmptied === true ? cleared(ast, left, name) : set(left, name, value), value);
        const rows = fields.flatMap(({ rows }) => rows);
        const kind = kindOf(ast);
        if (kind.list === undefined || isMixed(kind) || !(lists === "all" || lists.includes(nameOf(path)))) {
            return { value: filled, rows };
        }
        // A default or a "no" nobody chose looks like one people chose. In a row that lacks nothing, it is an answer.
        const kept = fields.filter(({ at, field, value }) => !hasFields(kindOf(at)) || !isUntouchedRow(at, field)
            || (holdsValue(at, value) && Result.isSuccess(checkOf(at)(value))));
        if (kept.length === fields.length)
            return { value: filled, rows };
        return {
            value: kept.map(({ name }) => get(filled, name)),
            rows: [[path, kept.map(({ name }) => Number(name))], ...kept.flatMap(({ rows }) => rows)],
            isEmptied: kept.length === 0 && (kind.nothing.length > 0 || kind.optional)
        };
    };
    const { isEmptied, rows, value } = visit(root, draft, "");
    return { draft: isEmptied === true ? cleared(root, draft, "") : value, kept: new Map(rows) };
};
export const isKept = (kept, path) => segments(path).every((segment, depth, keys) => kept.get(keys.slice(0, depth).join("."))?.includes(Number(segment)) ?? true);
/** The path on the page of one in the draft without the rows left out. */
export const onPagePath = (kept, path) => segments(path).reduce((page, segment) => child(page, String(kept.get(page)?.[Number(segment)] ?? segment)), "");
/** An error keeps the number its row has on the page, and what it counts are the rows that stay. */
export const onPage = ({ draft, kept }, found) => {
    const path = onPagePath(kept, found.path);
    return kept.has(path) ? { ...found, path, held: get(draft, found.path) } : { ...found, path };
};
/** Takes the rows left out off the page. A list with no rows left is empty on purpose, not one nobody filled in. */
export const keepOnly = (model, { draft, kept }) => {
    if (kept.size === 0)
        return model;
    // From the inside out and from the last row to the first, so that the others keep their place until their turn.
    const lists = [...kept].toSorted(([a], [b]) => segments(b).length - segments(a).length);
    const left = lists.reduce((made, [list, rows]) => {
        const before = get(made.draft, list);
        const gone = Array.isArray(before) ? [...before.keys()].filter((index) => !rows.includes(index)) : [];
        const next = gone.toReversed().reduce((now, index) => ({ ...without(now, list, index), draft: remove(now.draft, child(list, String(index))) }), made);
        return rows.length === 0 ? { ...next, at: { ...next.at, given: { ...next.at["given"], [list]: [] } } } : next;
    }, model);
    return { ...left, draft };
};
