import { Predicate } from "effect";
import { get } from "../path.js";
export const say = (key, params) => params === undefined ? { key } : { key, params };
/** What the check saw: a schema can trim a text first. One asked without `reportInput` doesn't say it. */
export const seenIn = ({ filter, held }) => filter?.input ?? held;
export const lengthIn = (facts) => {
    const meta = get(facts.filter, "filter.annotations.representation");
    if (!String(get(meta, "id")).endsWith("Length"))
        return undefined;
    const of = (name) => Number(get(meta, `payload.${name}Length`) ?? get(meta, `payload.${name}imum`));
    const seen = seenIn(facts);
    const count = Predicate.isString(seen) || Array.isArray(seen) ? seen.length : 0;
    const least = of("min");
    return { count, isLow: count < least, least, most: of("max") };
};
