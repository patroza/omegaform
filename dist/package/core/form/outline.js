import { Array as Arr, Order, Predicate, SchemaAST as AST } from "effect";
import { child, contains, get, nameOf, segments } from "../path.js";
import { canGo } from "./draft.js";
import { endOf, fieldsOf, isMixed, isRequired, kindOf, membersOf, rowIn, tagsOf } from "./read.js";
import { keysOf } from "./rows.js";
const rowsIn = ({ list }) => list === undefined ? [] : [...list.elements, ...list.rest];
const reaches = (ast, keys) => {
    const [key, ...rest] = keys;
    if (key === undefined)
        return true;
    const kind = kindOf(ast);
    return rowsIn(kind).some((row) => reaches(row, keys)) || kind.structs.some((struct) => {
        const field = fieldsOf(struct).get(key);
        return field !== undefined && reaches(field, rest);
    });
};
/** Whether a field stays off the page. */
export const leavesOut = ({ omit = [], pick }) => (name, ast) => omit.some((left) => contains(left, name))
    || (pick !== undefined && !pick.some((picked) => contains(picked, name)
        || (contains(name, picked) && reaches(ast, segments(picked).slice(segments(name).length)))));
const isStruct = ({ isUnion, structs }) => structs.length === 1 && !isUnion;
const isTagged = ({ isUnion, leaves, steps, structs }) => {
    const tags = structs.flatMap(tagsOf);
    return isUnion && leaves.length === 0
        && !membersOf(steps).some((member) => AST.isArrays(endOf(member)))
        && structs.every((struct) => tagsOf(struct).length > 0) && new Set(tags).size === tags.length;
};
export const outline = (ast, model, options) => {
    const { drawn, order = [] } = options;
    const drawable = (ast) => !isMixed(kindOf(ast)) && options.drawable(ast);
    const isLeftOut = leavesOut(options);
    const at = (path) => ({ name: nameOf(path), path });
    const positions = new Map(order.map((name, position) => [name, position]));
    const byOrder = Order.mapInput(Order.Number, ({ path }) => positions.get(nameOf(path)) ?? order.length);
    /** What a list holds, through the lists in it. */
    const itemsIn = (ast) => {
        const kind = kindOf(ast);
        return kind.list === undefined || kind.list.rest.length === 0 || isMixed(kind) || drawable(ast)
            ? [ast]
            : rowsIn(kind).flatMap(itemsIn);
    };
    const opens = (ast) => drawable(ast) || isStruct(kindOf(ast)) || isTagged(kindOf(ast));
    const isOwn = ({ ast }) => {
        const { list, structs } = kindOf(ast);
        return drawable(ast) || (list === undefined && structs.length === 0);
    };
    const fieldsIn = (struct, { around, now, path }) => {
        const within = new Set([...around, struct]);
        return Arr.sort([...fieldsOf(struct)].flatMap(([key, ast]) => key === "_tag" ? [] : [{ ast, path: child(path, key), now: child(now, key), around: within }]), byOrder);
    };
    const section = (struct, place) => {
        const { ast, now, path } = place;
        const optional = canGo(ast);
        if (optional && !Predicate.isObject(get(model.draft, now)))
            return [{ ...at(path), type: "absent" }];
        const fields = fieldsIn(struct, place);
        const blocks = fields.filter(isOwn).flatMap(draw);
        const held = fields.filter(Predicate.not(isOwn)).flatMap(draw);
        return optional || blocks.some(({ type }) => type !== "undrawn")
            ? [{ ...at(path), type: "section", optional, blocks }, ...held]
            : [...blocks, ...held];
    };
    const union = ({ structs }, place) => {
        const tag = at(child(place.path, "_tag"));
        const held = get(model.draft, child(place.now, "_tag"));
        const branch = structs.find((struct) => tagsOf(struct).some((known) => known === held));
        return [
            ...(isLeftOut(tag.name, place.ast) ? [] : [{ ...tag, type: drawn.has(tag.name) ? "custom" : "tag" }]),
            ...(branch === undefined ? [] : fieldsIn(branch, { ...place, around: new Set(place.around) }).flatMap(draw))
        ];
    };
    const list = (rows, { around, now, path }) => ({
        ...at(path),
        type: "list",
        rows: keysOf(model, now).keys.flatMap((key, index) => {
            const ast = rowIn(rows, index);
            if (ast === undefined)
                return [];
            const row = child(path, `#${key}`);
            const blocks = unwrapped({ ast, path: row, now: child(now, String(index)), around });
            return [{ path: row, index, plain: drawable(ast), blocks }];
        })
    });
    const draw = (place) => {
        const { around, ast, path } = place;
        const here = at(path);
        if (isLeftOut(here.name, ast))
            return [];
        if (drawn.has(here.name))
            return [{ ...here, type: "custom" }];
        const items = itemsIn(ast);
        if (items.some((item) => kindOf(item).structs.some((struct) => around.has(struct)))) {
            return isRequired(ast) ? [{ ...here, type: "undrawn" }] : [];
        }
        if (drawable(ast))
            return [{ ...here, type: "field" }];
        if (!items.every(opens))
            return [{ ...here, type: "undrawn" }];
        const kind = kindOf(ast);
        const [struct] = kind.structs;
        if (kind.list !== undefined)
            return [list(kind.list, place)];
        return struct !== undefined && isStruct(kind) ? section(struct, place) : union(kind, place);
    };
    /** The root and a row have no section of their own. */
    const unwrapped = (place) => {
        const kind = kindOf(place.ast);
        const [struct] = kind.structs;
        return struct !== undefined && isStruct(kind) ? fieldsIn(struct, place).flatMap(draw) : draw(place);
    };
    return unwrapped({ ast, path: "", now: "", around: new Set() });
};
