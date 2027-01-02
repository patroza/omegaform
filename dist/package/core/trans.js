import { Predicate } from "effect";
// `Schema.TemplateLiteral` says the same, and adds 1.2 kB gzipped to every app.
export const isErrorKey = (key) => key.includes(".errors.");
export function resolveTrans(input) {
    if (input === undefined || Predicate.isFunction(input))
        return input;
    return (key, params) => {
        // SAFETY: the key was just found in it.
        const entry = Object.hasOwn(input, key) ? input[key] : undefined;
        if (Predicate.isString(entry))
            return entry;
        if (Predicate.isFunction(entry)) {
            // SAFETY: `Messages` only permits functions taking the key's params object and returning text or `undefined`.
            return entry(params ?? {});
        }
        return undefined;
    };
}
export function mergeTrans(override, base) {
    if (override === undefined || base === undefined)
        return override ?? base;
    return (key, params) => override(key, params) ?? base(key, params);
}
