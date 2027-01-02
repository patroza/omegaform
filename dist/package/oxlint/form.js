import { Predicate } from "effect";
import { ancestors, blockOf, calledName, calledOn, callsIn, callsOf, declarationSeen, effectImports, givenWhole, isFunction, isInside, isInVariable, isUndefined, localNames, memberKey, programOf, property, reads, taken, uses } from "./ast.js";
import { inputOptionsIn, isForm, partAt, usesModules } from "./modules.js";
const destructured = (call, local) => {
    const declarator = declarationSeen(call, ({ id }) => id.type === "ObjectPattern" && localNames(id).includes(local));
    const init = declarator?.init;
    if (declarator === undefined || (init?.type !== "Identifier" && init?.type !== "CallExpression"))
        return undefined;
    const component = taken(declarator.id, declarator).named.find((name) => name.local === local)?.key;
    const source = init.type === "Identifier" ? init.name : declarator.id;
    return component === undefined || isFromEffect(call, source) ? undefined : { component, source };
};
const isFromEffect = (node, source) => Predicate.isString(source) && effectImports(node).includes(source);
const drawnBy = (call) => {
    if (call.callee.type === "Identifier")
        return destructured(call, call.callee.name);
    const component = calledName(call);
    const source = calledOn(call);
    return component === undefined || source === undefined || isFromEffect(call, source)
        ? undefined
        : { component, source };
};
/** `SupplierForm(h, { view })`. A form of another file is known by its `submit`, which no other component has. */
const isModular = (call, view) => {
    const { callee } = call;
    if (callee.type !== "Identifier" || !usesModules(call) || isFromEffect(call, callee.name))
        return false;
    return isForm(partAt(callee)) || uses(taken(view.params[0], view), "submit").length > 0;
};
const viewOf = (call) => {
    const view = property(call.arguments[1], "view");
    return isFunction(view) && (drawnBy(call)?.component === "Form" || isModular(call, view)) ? view : undefined;
};
const madeBy = (call, source) => {
    const init = declarationSeen(call, ({ id }) => id === source || nameOf(id) === source)?.init;
    return init?.type === "CallExpression" && calledName(init) === "make" ? init : undefined;
};
/** Follows `const rows = people.rows`. */
const readsOf = (node) => {
    const name = node.parent?.type === "VariableDeclarator" ? nameOf(node.parent.id) : undefined;
    return name === undefined ? [node] : reads(blockOf(node), name);
};
const savesIn = (made) => {
    const save = property(made?.arguments[2], "save");
    return save !== undefined && !isUndefined(save);
};
const listAt = (call, path) => {
    const { parent } = call;
    const declared = parent.type === "VariableDeclarator" ? parent : undefined;
    const list = taken(declared?.id, blockOf(call));
    const member = memberKey(call);
    return {
        call,
        path,
        name: nameOf(declared?.id),
        uses: (key) => (member === key ? [parent] : uses(list, key)).flatMap(readsOf),
        isGivenWhole: declared === undefined ? member === undefined : givenWhole(list)
    };
};
const rowsOf = (list) => list.uses("rows").flatMap(({ parent }) => parent?.type === "MemberExpression" && parent.parent.type === "CallExpression" && parent.parent.callee === parent
    ? parent.parent.arguments.filter(isFunction)
    : []);
const nameOf = (node) => node?.type === "Identifier" ? node.name : undefined;
const given = (call) => call.arguments.flatMap((argument) => argument.type === "ObjectExpression"
    ? argument.properties.map((entry) => entry.type === "Property" ? entry.value : entry.argument)
    : [argument]);
const drawnComponents = ["Input", "AutoGen", "Errors", "Status"];
const isComponent = (name) => name !== undefined && drawnComponents.includes(name);
/** `A.Form(h, …)`, whose parts get `h` too: `A.Input(h, "name")`. */
const omegaWay = (call, h, parts, region) => {
    const source = drawnBy(call)?.source;
    return {
        scope: region,
        drawing: (candidate) => {
            const [given, second, third] = candidate.arguments;
            if (nameOf(given) !== h)
                return undefined;
            const drawn = drawnBy(candidate);
            const component = drawn?.source === source ? drawn?.component : undefined;
            if (!isComponent(component))
                return undefined;
            const [path, options] = component === "Input" ? [second, third] : [undefined, second];
            return { call: candidate, component, path, options: options === undefined ? [] : [options] };
        },
        lists: callsOf(parts, "array").map((list) => listAt(list, list.arguments[0])),
        saves: savesIn(madeBy(call, source)),
        passed: [h, ...parts.whole],
        names: { errors: "Errors(h)", status: "Status(h)" }
    };
};
const componentOf = ({ module, name }) => {
    if (module === "Input")
        return name === "branch" ? "Field" : "Input";
    if (module === "AutoGen")
        return name === "fields" ? "AutoGen" : "Field";
    if (module === "Field")
        return name === "make" ? "Field" : undefined;
    if (module === "Rows")
        return name === "make" ? "Rows" : undefined;
    if (module === "Feedback")
        return name === "errors" ? "Errors" : "Status";
    return undefined;
};
const needsPath = ["Input", "Field", "Rows"];
/** `SupplierForm(h, …)`. Its parts get the form, `Input.text(SupplierForm, "name")`, and need no `h`. */
const modularWay = (call, h, parts) => {
    const form = nameOf(call.callee) ?? "";
    const given = parts.whole.flatMap((local) => reads(parts.scope, local));
    const isOurs = (node) => node !== undefined && (nameOf(node) === form || given.includes(node));
    const drawing = (candidate) => {
        const part = partAt(candidate);
        if (part !== undefined) {
            const component = componentOf(part);
            return component === undefined || !isOurs(part.form)
                || (part.path === undefined && needsPath.includes(component))
                ? undefined
                : { call: candidate, component, path: part.path, options: part.options };
        }
        // An input of another file: `rating(form, "score")`.
        const [first, path, ...options] = candidate.arguments;
        return isOurs(first) && (path?.type === "Literal" || path?.type === "TemplateLiteral")
            ? { call: candidate, component: "Input", path, options }
            : undefined;
    };
    const scope = programOf(call);
    const lists = callsIn(scope).flatMap((candidate) => {
        const list = drawing(candidate);
        return list?.component === "Rows" ? [listAt(candidate, list.path)] : [];
    });
    return {
        scope,
        drawing,
        lists,
        saves: partAt(call.callee)?.given.includes("withSave") ?? false,
        passed: [h, form, ...parts.whole, ...lists.flatMap(rowsOf).flatMap(({ params }) => params.flatMap(localNames))],
        names: { errors: `Feedback.errors(${form})`, status: `Feedback.status(${form})` }
    };
};
const formAt = (call) => {
    const view = viewOf(call);
    const h = nameOf(call.arguments[0]);
    if (view === undefined || h === undefined)
        return undefined;
    const region = ancestors(call).findLast(isFunction) ?? programOf(call);
    const parts = taken(view.params[0], view);
    const isOmega = drawnBy(call) !== undefined;
    const { drawing, lists: all, names, passed, saves, scope } = isOmega
        ? omegaWay(call, h, parts, region)
        : modularWay(call, h, parts);
    const otherViews = callsIn(scope).flatMap((other) => {
        const otherView = viewOf(other);
        return otherView === undefined || isInside(call, other) ? [] : [otherView];
    });
    const isOurs = (node) => !otherViews.some((other) => isInside(node, other));
    const lists = all.filter((list) => isOurs(list.call));
    const roots = uses(parts, "root");
    return {
        call,
        view,
        drawn: (component) => callsIn(scope).flatMap((candidate) => {
            const drawn = isOurs(candidate) ? drawing(candidate) : undefined;
            return drawn?.component === component ? [drawn] : [];
        }),
        part: (name) => callsOf(parts, name),
        lists,
        rows: lists.flatMap(rowsOf),
        isKept: (node) => {
            if (isInside(node, view))
                return isInVariable(node, view);
            return !isOmega || isInVariable(node, region);
        },
        saves,
        hasUnseenHelper: callsIn(region).some((candidate) => /^[a-z]/.test(calledName(candidate) ?? "")
            && given(candidate).some((node) => passed.includes(nameOf(node) ?? "") || roots.includes(node))
            && isOurs(candidate)
            && (isInside(candidate, view) || isInVariable(candidate, region))
            && (isOmega || (partAt(candidate) === undefined && drawing(candidate) === undefined))),
        names
    };
};
/** `A.Input(…)`, or `Field(…)` after `const { Input: Field } = form.make(…)`, inside a form or not. */
const isInput = (call) => drawnBy(call)?.component === "Input" && nameOf(call.arguments[0]) !== undefined
    && call.arguments[1] !== undefined && call.arguments[1].type !== "ObjectExpression";
/** An option of an input or of `AutoGen`, from the nearest place that gives it. */
export const optionOf = ({ options }, name) => options.map((given) => property(given, name)).find((value) => value !== undefined);
export const attributeOf = (call, name) => {
    const isSet = call.arguments.some((argument) => property(property(argument, "attrs"), name) !== undefined);
    // Last, because it goes through the whole file.
    const options = isSet ? inputOptionsIn(call) ?? (isInput(call) ? call.arguments[2] : undefined) : undefined;
    return property(property(options, "attrs"), name);
};
/** A rule that looks at each form of the file. */
export const formVisitor = (check) => ({
    CallExpression: (call) => {
        const form = formAt(call);
        if (form !== undefined)
            check(form);
    }
});
