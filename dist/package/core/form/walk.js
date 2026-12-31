import { Predicate } from "effect";
import { get, set } from "../path.js";
import { structOf } from "./draft.js";
import { fieldsOf, kindOf, rowIn } from "./read.js";
/** Gives `value` itself back when `f` changes nothing. */
export const mapLeaves = (ast, value, f) => {
    const kind = kindOf(ast);
    const { list } = kind;
    if (list !== undefined && Array.isArray(value)) {
        return value.reduce((made, row, index) => {
            const type = rowIn(list, index);
            return type === undefined ? made : set(made, String(index), mapLeaves(type, row, f));
        }, value);
    }
    const struct = Predicate.isObject(value) ? structOf(kind, value) : undefined;
    if (struct === undefined)
        return f(value, kind);
    return [...fieldsOf(struct)].reduce((made, [name, type]) => {
        const before = get(value, name);
        const after = before === undefined ? before : mapLeaves(type, before, f);
        return after === before ? made : set(made, name, after);
    }, value);
};
