import { Predicate } from "effect";
/** Whether a path segment addresses a row. */
export const isIndex = (segment) => /^(?:0|[1-9]\d*)$/.test(segment);
/** Whether a path segment is the key of a row, `#3`. */
export const isRowKey = (segment) => /^#\d+$/.test(segment);
export const segments = (path) => path === "" ? [] : path.split(".");
/** `people.0.name` and `people.#3.name` as `people.name`. */
export const nameOf = (path) => segments(path).filter((segment) => !isIndex(segment) && !isRowKey(segment)).join(".");
export const child = (path, name) => path === "" ? name : `${path}.${name}`;
export const parentOf = (path) => segments(path).slice(0, -1).join(".");
export const contains = (around, path) => around === "" || path === around || path.startsWith(`${around}.`);
/** `path` and everything around it, from the outside: `""`, `people`, `people.0`. */
export const around = (path) => {
    const keys = segments(path);
    return ["", ...keys.map((_, depth) => keys.slice(0, depth + 1).join("."))];
};
const hasOwn = (value, key) => Predicate.isObjectOrArray(value) && Object.hasOwn(value, key) && (!Array.isArray(value) || isIndex(key));
const find = (value, path) => segments(path).reduce((found, key) => found !== undefined && hasOwn(found.value, key) ? { value: found.value[key] } : undefined, { value });
export const has = (value, path) => find(value, path) !== undefined;
/** The value at `path`, or `undefined` when a step is missing. `has` tells the two apart. */
export const get = (value, path) => find(value, path)?.value;
const withEntry = (container, key, next) => {
    if (Array.isArray(container) || (isIndex(key) && !Predicate.isObjectOrArray(container))) {
        // Neither a spread nor `with`: they would fill in the rows that are missing.
        return Object.assign(Array.isArray(container) ? container.slice() : [], { [key]: next });
    }
    return { ...(Predicate.isObjectOrArray(container) ? container : undefined), [key]: next };
};
/** Replaces the value at `path`, creating the containers it needs. A key that isn't a row leaves an array as it is. */
export const set = (value, path, next) => {
    const go = (current, keys) => {
        const [key, ...rest] = keys;
        if (key === undefined)
            return next;
        if (Array.isArray(current) && !isIndex(key))
            return current;
        const present = hasOwn(current, key);
        const before = present ? current[key] : undefined;
        const after = go(before, rest);
        return present && Object.is(before, after) ? current : withEntry(current, key, after);
    };
    return go(value, segments(path));
};
/** Takes out a key, or a row with the ones after it moving up. */
export const remove = (value, path) => {
    const key = segments(path).at(-1);
    if (key === undefined || !has(value, path))
        return value;
    const parentPath = parentOf(path);
    const parent = get(value, parentPath);
    if (Array.isArray(parent))
        return set(value, parentPath, parent.filter((_, row) => row !== Number(key)));
    // SAFETY: `has` found `key` in `parent`, so `parent` is an object.
    const { [key]: _, ...next } = parent;
    return set(value, parentPath, next);
};
