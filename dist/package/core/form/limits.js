import { Predicate } from "effect";
import { get } from "../path.js";
import { endOf } from "./read.js";
export const limitIn = ({ filter }) => {
    const meta = get(filter.annotations, "representation");
    const of = (name) => get(meta, `payload.${name}`);
    const [, name = "", date] = /is(.*?)(Date)?$/.exec(String(get(meta, "id"))) ?? [];
    const either = (limit) => of(`exclusive${limit}`) === true || of(limit.toLowerCase()) === undefined;
    return {
        name,
        isDate: date !== undefined,
        least: of("minimum") ?? of("minLength") ?? of("exclusiveMinimum"),
        most: of("maximum") ?? of("maxLength") ?? of("exclusiveMaximum"),
        isAbove: either("Minimum"),
        isBelow: either("Maximum")
    };
};
export const isLow = ({ isAbove, least, most }, value, of = Number) => least !== undefined && (most === undefined || (isAbove ? value <= of(least) : value < of(least)));
const filtersIn = (check) => Predicate.isTagged(check, "FilterGroup") ? check.checks.flatMap(filtersIn) : [check];
const limitsAt = (kind) => (endOf(kind?.leaves[0] ?? []).checks ?? []).flatMap(filtersIn).map((filter) => limitIn({ filter }));
const lengthsOf = (kind, limit) => limitsAt(kind).flatMap(({ name, [limit]: length }) => name.endsWith("Length") && Predicate.isNumber(length) ? [length] : []);
export const longest = (kind) => Math.min(...lengthsOf(kind, "most"));
export const shortest = (kind) => Math.max(...lengthsOf(kind, "least"));
/** Every check applies, so the strongest one is the limit. */
export const numbersOf = (kind) => {
    const limits = limitsAt(kind);
    const strongest = (select, of, isExclusive) => {
        const found = limits.map(of).flatMap(([limit, excludes]) => excludes === isExclusive && Predicate.isNumber(limit) ? [limit] : []);
        return found.length === 0 ? undefined : select(...found);
    };
    const least = ({ isAbove, least }) => [least, isAbove];
    const most = ({ isBelow, most }) => [most, isBelow];
    return {
        integer: limits.some(({ name }) => name === "Int"),
        minimum: strongest(Math.max, least, false),
        exclusiveMinimum: strongest(Math.max, least, true),
        maximum: strongest(Math.min, most, false),
        exclusiveMaximum: strongest(Math.min, most, true)
    };
};
