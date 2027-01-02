import { Array as Arr, Predicate } from "effect";
import { child, contains, get, has, isIndex, segments } from "../path.js";
import { kindAt } from "./read.js";
export const keysOf = ({ at, draft }, list) => {
    const rows = get(draft, list);
    const count = Array.isArray(rows) ? rows.length : 0;
    // SAFETY: only this module writes here.
    const { keys, next, ...held } = (at["rows"]?.[list] ?? { keys: [], next: 0 });
    // Rows that came in another way, such as from `initial`.
    const added = Arr.makeBy(Math.max(0, count - keys.length), (index) => next + index);
    return { ...held, keys: [...keys, ...added].slice(0, count), next: next + added.length };
};
/** A row is found by its key, as in `people.#3`. */
const find = (model, path) => {
    let now = "";
    for (const segment of segments(path)) {
        const isKey = segment.startsWith("#");
        now = child(now, isKey ? String(keysOf(model, now).keys.indexOf(Number(segment.slice(1)))) : segment);
        if (isKey && !has(model.draft, now))
            return undefined;
    }
    return now;
};
export const keep = (model, list, keys) => ({
    ...model,
    at: { ...model.at, find: { "": find }, rows: { ...model.at["rows"], [list]: keys } }
});
const listsIn = (value, path = "") => [
    ...(Array.isArray(value) ? [path] : []),
    ...(Array.isArray(value) || Predicate.isObject(value)
        ? Object.entries(value).flatMap(([name, held]) => listsIn(held, child(path, name)))
        : [])
];
/**
 * New keys, never used before, for the rows of each list that isn't the same any more. So nothing a page or a control
 * kept for a row stays with another one.
 */
export const rekeyed = (before, after, { around = "", isSame = Object.is } = {}) => {
    const lists = new Set([
        ...listsIn(get(after.draft, around), around),
        ...listsIn(get(before.draft, around), around),
        ...Object.keys(before.at["rows"] ?? {}).filter((list) => around === "" || contains(around, list))
    ]);
    return [...lists].reduce((model, list) => {
        const rows = get(after.draft, list);
        const held = keysOf(before, list);
        const count = Array.isArray(rows) ? rows.length : 0;
        if (isSame(rows, get(before.draft, list)))
            return keep(model, list, { ...held, from: held.keys });
        const keys = count === 0 ? [] : Arr.makeBy(count, (index) => held.next + index);
        return keep(model, list, { keys, next: held.next + count, from: keys });
    }, after);
};
/** What the modules keep by path, with each path moved, or left out. */
export const moveKept = (at, moved) => Object.fromEntries(Object.entries(at).map(([name, held]) => [
    name,
    Object.fromEntries(Object.entries(held).flatMap(([path, value]) => moved(path).map((to) => [to, value])))
]));
export const without = (model, list, index) => {
    const moved = (path) => {
        if (path === list || !contains(list, path))
            return [path];
        const [row, ...inside] = segments(list === "" ? path : path.slice(list.length + 1));
        if (Number(row) === index)
            return [];
        return [[...segments(list), Number(row) > index ? Number(row) - 1 : row, ...inside].join(".")];
    };
    const { keys, ...held } = keysOf(model, list);
    return keep({
        ...model,
        at: moveKept(model.at, moved),
        edited: model.edited.flatMap(moved),
        shown: model.shown.flatMap(moved)
    }, list, { ...held, keys: keys.filter((_, row) => row !== index) });
};
/** The rows around a path, counted from 1: `2.1` for `users.1.phones.0.number`, and nothing outside any list. */
export const rowNumbers = (ast, draft, path) => {
    const keys = segments(path);
    return keys.flatMap((key, depth) => isIndex(key) && kindAt(ast, keys.slice(0, depth).join("."), draft)?.list?.rest.length === 1 ? [Number(key) + 1] : []).join(".");
};
// SAFETY: only the rows write here.
export const removedIn = ({ at }) => at["removed"]?.[""];
export const justRemoved = (model) => {
    const removed = removedIn(model);
    return removed?.draft === model.draft && removed?.shown === model.shown ? removed : undefined;
};
