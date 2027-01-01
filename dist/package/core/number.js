import { Predicate } from "effect";
export const parseNumber = (text) => {
    const trimmed = text.trim();
    if (!/^-?(\d+([.,]\d+)?|[.,]\d+)$/.test(trimmed))
        return undefined;
    const value = Number(trimmed.replace(",", "."));
    return Number.isFinite(value) ? value : undefined;
};
// `String` writes exponents for very large and very small numbers. Shared, as setting up a formatter is slow.
// Always `en-US`, for a `.` and the digits `parseNumber` reads: people see the `separator` of the translation.
const plain = /* @__PURE__ */ (() => new Intl.NumberFormat("en-US", { useGrouping: false, maximumSignificantDigits: 21 }))();
export const formatNumber = (value, separator) => plain.format(value).replace(".", separator);
// `toFixed` takes 100 at most.
const decimals = (value) => Math.min(formatNumber(value, ".").split(".")[1]?.length ?? 0, 100);
// Rounded to the decimals of its terms, so that 0.1 + 0.2 is 0.3.
const sum = (a, b) => Number((a + b).toFixed(Math.max(decimals(a), decimals(b))));
export const finiteIn = (value) => Predicate.isNumber(value) && Number.isFinite(value) ? value : undefined;
const strongest = (select, ...limits) => {
    const found = limits.filter((limit) => limit !== undefined);
    return found.length === 0 ? undefined : select(...found);
};
export const limitsOf = ({ exclusiveMaximum: below, exclusiveMinimum: above, integer, maximum, minimum }, options) => {
    const step = options.step ?? 1;
    return {
        min: options.min
            ?? strongest(Math.max, minimum, integer && above !== undefined ? Math.floor(above) + 1 : above),
        max: options.max
            ?? strongest(Math.min, maximum, integer && below !== undefined ? Math.ceil(below) - 1 : below),
        step,
        largeStep: Number((step * 10).toFixed(decimals(step)))
    };
};
/** The value `by` away, within the limits. One already at or past the limit it is heading for stays. */
export const stepNumber = (value, by, { max, min }) => {
    const limit = by > 0 ? max : min;
    if (value !== undefined && limit !== undefined && (by > 0 ? value >= limit : value <= limit))
        return value;
    return Math.min(Math.max(sum(value ?? 0, by), min ?? -Infinity), max ?? Infinity);
};
