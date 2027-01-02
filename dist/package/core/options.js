import { Predicate } from "effect";
export const isValue = (value) => Predicate.isString(value) || Predicate.isNumber(value) || Predicate.isBoolean(value) || Predicate.isBigInt(value);
// Two values may read the same, such as 1 and "1".
const freeKey = (taken, key) => taken.has(key) ? freeKey(taken, `${key}'`) : key;
/** `undefined` for a field nobody chooses from. */
export const optionsFor = (declared, given, held, trans) => {
    const labelOf = (value) => {
        if (value === true)
            return trans?.("form.yes") ?? "Yes";
        if (value === false)
            return trans?.("form.no") ?? "No";
        return value === "" ? trans?.("form.empty") ?? "Empty" : String(value);
    };
    const offered = given ?? declared?.map((value) => ({ value, label: labelOf(value) }));
    if (offered === undefined)
        return undefined;
    const known = new Set(offered.map(({ value }) => value));
    // Drawn too, so that nothing people can't see gets submitted.
    const others = (Array.isArray(held) ? held : [held]).filter((value) => !known.has(value) && (value !== "" || declared?.includes("")));
    const all = [...offered, ...others.map((value) => ({ value, label: labelOf(value) }))];
    // The empty key is no choice.
    const [values, keys] = [new Set(), new Set([""])];
    return all.flatMap(({ label, value }) => {
        // Two lists joined in a union may share a value.
        if (!isValue(value) || values.has(value))
            return [];
        const key = freeKey(keys, String(value));
        values.add(value);
        keys.add(key);
        return [{ value, key, label, remove: trans?.("form.remove", { label }) ?? `Remove ${label}` }];
    });
};
export const textsFor = (label, trans) => ({
    clear: trans?.("form.clear", { label }) ?? `Clear ${label}`,
    noMatch: trans?.("form.no_match") ?? "No option matches",
    close: trans?.("form.close") ?? "Close",
    removed: trans?.("form.removed") ?? "removed"
});
