import { Predicate, Result, Schema, SchemaAST as AST } from "effect";
import { memoize } from "effect/Function";
import { get, isIndex, segments } from "../path.js";
const stepsOf = (ast) => {
    const next = ast.encoding !== undefined
        ? ast.encoding.at(-1)?.to
        : AST.isSuspend(ast) ? ast.thunk() : undefined;
    return next === undefined ? [ast] : [ast, ...stepsOf(next)];
};
export const endOf = (steps) => steps.at(-1) ?? AST.never;
export const membersOf = (steps) => {
    const end = endOf(steps);
    return AST.isUnion(end) ? end.types.flatMap((type) => membersOf([...steps, ...stepsOf(type)])) : [steps];
};
const isStruct = (ast) => AST.isObjects(ast) && (ast.propertySignatures.length > 0 || ast.indexSignatures.length === 0);
// Rows after a repeated part have no fixed position, so a form can't address them.
const isList = (ast) => AST.isArrays(ast) && ast.rest.length <= 1;
export const kindOf = /* @__PURE__ */ (() => memoize((declared) => {
    const steps = stepsOf(declared);
    const members = membersOf(steps);
    const ends = members.map(endOf);
    const present = members.filter((member) => !AST.isNull(endOf(member)) && !AST.isUndefined(endOf(member)));
    // What a secret holds stays closed when it is more than one value.
    const open = members.filter((member) => !member.some((step) => isOwn(step, "Redacted"))).map(endOf);
    const [structs, lists] = [open.filter(isStruct), open.filter(isList)];
    const inside = [...structs, ...lists];
    const [first = steps, ...others] = present;
    return {
        // The title of one option isn't the title of the field.
        steps: first.filter((step) => others.every((member) => member.includes(step))),
        optional: AST.isOptional(endOf(steps)),
        nothing: [...ends.some(AST.isUndefined) ? [undefined] : [], ...ends.some(AST.isNull) ? [null] : []],
        structs,
        list: structs.length === 0 ? lists[0] : undefined,
        leaves: present.filter((member) => !inside.includes(endOf(member))),
        isUnion: structs.length > 0 && present.length > 1
    };
}))();
/** What a schema says about a value. Nothing when it can't be asked here: it needs a service, or a filter throws. */
export const answerOf = (ast, value) => {
    try {
        return Schema.decodeUnknownResult(Schema.make(ast))(value, { errors: "all" });
    }
    catch {
        return undefined;
    }
};
/** Whether a field needs an answer: nothing isn't one, and neither is an empty text or list the schema refuses. */
export const isRequired = /* @__PURE__ */ (() => memoize((declared) => {
    const { leaves: [leaf = []], list, nothing, optional } = kindOf(declared);
    if (optional || nothing.length > 0)
        return false;
    if (list === undefined && !AST.isString(endOf(leaf)))
        return true;
    const answer = answerOf(declared, list ? [] : "");
    if (answer !== undefined)
        return Result.isFailure(answer);
    // A check that can't be asked here. The length still says it.
    return endOf(leaf).checks?.some(({ annotations }) => Number(get(annotations, "representation.payload.minLength")) > 0) === true;
}))();
export const valuesIn = (ast) => AST.isLiteral(ast) ? [ast.literal] : AST.isEnum(ast) ? ast.enums.map(([, value]) => value) : [];
export const valuesOf = ({ leaves }) => leaves.flatMap((leaf) => valuesIn(endOf(leaf)));
/** The issues that only lead to one inside say nothing. */
export const annotationsOf = (issue) => get(issue, "filter.annotations") ?? ("issue" in issue || Predicate.isTagged(issue, "Composite")
    ? undefined
    : get(issue, "annotations") ?? get(issue, "ast.annotations"));
/** What is on the key describes this field, so it wins. */
export const noteOf = (steps, name) => steps.flatMap(({ annotations, checks, context }) => [context?.annotations, checks?.at(-1)?.annotations, annotations].map((notes) => notes?.[name])).find(Predicate.isString);
export const fieldsOf = /* @__PURE__ */ (() => memoize((struct) => new Map(struct.propertySignatures.flatMap(({ name, type }) => Predicate.isSymbol(name) ? [] : [[String(name), type]]))))();
export const tagsOf = (struct) => {
    const tag = fieldsOf(struct).get("_tag");
    return tag === undefined ? [] : valuesOf(kindOf(tag));
};
export const rowIn = ({ elements, rest }, index) => elements[index] ?? rest[0];
/** Whether the first rows of a list differ from the others, as in a tuple with a rest. */
export const isMixed = ({ list }) => list !== undefined && list.elements.some((element) => element !== list.rest[0]);
export const isOwn = (ast, name) => AST.isDeclaration(ast) && get(ast.annotations, "representation.id") === `effect/schema/${name}`;
export const structsFor = ({ structs }, value) => {
    const tag = get(value, "_tag");
    const named = tag === undefined ? [] : structs.filter((struct) => tagsOf(struct).some((known) => known === tag));
    return named.length > 0 ? named : structs;
};
/** One place for each branch that `draft` may be on. */
export const placesAt = (ast, path, draft) => {
    let [places, value] = [[ast], draft];
    for (const key of segments(path)) {
        const held = value;
        places = places.flatMap((place) => {
            const kind = kindOf(place);
            const inside = kind.list !== undefined
                ? isIndex(key) ? [rowIn(kind.list, Number(key))] : []
                : structsFor(kind, held).map((struct) => fieldsOf(struct).get(key));
            return inside.filter((found) => found !== undefined);
        });
        value = get(held, key);
    }
    return places;
};
export const kindAt = (ast, path, draft) => {
    const [place] = placesAt(ast, path, draft);
    return place && kindOf(place);
};
