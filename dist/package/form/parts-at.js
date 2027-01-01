import { Predicate } from "effect";
/** With both, with the form first, or with the path first. */
export const partsAt = (partsOf, args) => {
    // SAFETY: the types of the function say what comes at each place, and what comes back.
    const [first, second, third] = args;
    const parts = Predicate.isString(first)
        ? (form) => partsOf(form, first, second)
        : second === undefined
            ? (path, options) => partsOf(first, path, options)
            : partsOf(first, second, third);
    // SAFETY: and they say what comes back.
    return parts;
};
