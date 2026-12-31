import { Result, SchemaAST as AST } from "effect";
import { around, get } from "../path.js";
import { endOf, kindAt, kindOf, valuesOf } from "./read.js";
export const listedIn = (kind) => {
    if (kind === undefined)
        return undefined;
    const [row] = kind.list?.rest ?? [];
    if (row !== undefined)
        return listedIn(kindOf(row));
    const values = valuesOf(kind);
    if (values.length > 0)
        return values;
    return kind.leaves.some((leaf) => AST.isBoolean(endOf(leaf))) ? [true, false] : undefined;
};
/** What is wrong inside a list that one control draws is wrong with the list. */
export const onTheList = (ast, check, isOne) => {
    const moved = (draft) => (found) => {
        const path = around(found.path).findLast((path) => isOne(path) && kindAt(ast, path, draft)?.list !== undefined);
        return path === undefined ? found : { held: get(draft, found.path), ...found, path };
    };
    return (draft, isTaken) => Result.mapError(check(draft, isTaken), (all) => all.map(moved(draft)));
};
