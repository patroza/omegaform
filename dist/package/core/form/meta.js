import { SchemaAST as AST } from "effect";
import { isIso } from "./date-words.js";
import { isDate } from "./draft.js";
import { longest, numbersOf, shortest } from "./limits.js";
import { endOf, isOwn, isRequired, kindOf, noteOf, valuesIn, valuesOf } from "./read.js";
import { labelOf } from "./secrets.js";
// SAFETY: the entries are the ones of `fields` without those that are `undefined`, which is the type returned.
const defined = (fields) => Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
const finite = (value) => Number.isFinite(value) ? value : undefined;
const secretIn = (steps) => {
    const secret = steps.find((step) => isOwn(step, "Redacted"));
    if (secret === undefined)
        return undefined;
    return { label: labelOf(secret) };
};
/** The `null` of a secret that holds one. It has no annotations, unlike a declaration of Effect. */
const isEmptyInside = (leaf) => {
    const end = endOf(leaf);
    return AST.isDeclaration(end) && end.annotations === undefined && secretIn(leaf) !== undefined;
};
/** What takes any value comes before a literal: that is what people edit. */
const drawnFirst = (kind) => {
    const leaves = kind.leaves.filter((leaf) => !isEmptyInside(leaf));
    const open = leaves.find((leaf) => valuesIn(endOf(leaf)).length === 0);
    return { ...kind, leaves: open === undefined ? leaves : [open, ...leaves.filter((leaf) => leaf !== open)] };
};
export const metaOf = (ast) => {
    const { list, structs } = kindOf(ast);
    return structs.length > 0 || list !== undefined ? undefined : leafOf(ast);
};
export const nullableOf = ({ nothing }) => {
    if (nothing.length === 0)
        return false;
    return nothing[0] === null ? "null" : "undefined";
};
export const leafOf = (ast) => {
    const kind = drawnFirst(kindOf(ast));
    const { optional, steps } = kind;
    const { leaves } = kind;
    const [leaf = []] = leaves;
    const end = endOf(leaf);
    const base = {
        ast,
        required: isRequired(ast),
        nullable: nullableOf(kind),
        optionalKey: optional,
        title: noteOf(steps, "title"),
        secret: secretIn(leaf)
    };
    const options = valuesOf(kind);
    if (valuesIn(end).length > 0)
        return { ...base, type: "select", options };
    if (leaf.some(isDate)) {
        return { ...base, type: "date", encoded: !AST.isString(end) ? "Date" : leaves.every(isIso) ? "iso" : "string" };
    }
    if (AST.isString(end)) {
        const limits = { minLength: finite(shortest(kind)), maxLength: finite(longest(kind)), format: noteOf(leaf, "format") };
        return { ...base, type: "string", ...defined(limits) };
    }
    if (AST.isNumber(end)) {
        const { integer, ...limits } = numbersOf(kind);
        return { ...base, type: "number", integer, ...defined(limits) };
    }
    return { ...base, type: AST.isBoolean(end) ? "boolean" : "unknown" };
};
