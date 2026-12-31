import { Predicate } from "effect";
import { get } from "../path.js";
export const say = (key, params) => params === undefined ? { key } : { key, params };
export const lengthIn = ({ filter, held }) => {
    const meta = get(filter?.filter.annotations, "representation");
    if (!String(get(meta, "id")).endsWith("Length"))
        return undefined;
    const of = (name) => Number(get(meta, `payload.${name}Length`) ?? get(meta, `payload.${name}imum`));
    const count = Predicate.isString(held) || Array.isArray(held) ? held.length : 0;
    const [least, most] = [of("min"), of("max")];
    return { count, isLow: count < least, least, most };
};
