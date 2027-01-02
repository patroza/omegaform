import { Function, Predicate } from "effect";
import { blockOf, calledName, descendants, isInside, memberKey, programOf, taken } from "./ast.js";
const fromModule = /^@omega-effect\/form\/([A-Z]\w*)$/;
const importsOf = /* @__PURE__ */ (() => Function.memoize((program) => descendants(program).flatMap((node) => {
    const module = node.type === "ImportDeclaration" ? fromModule.exec(node.source.value)?.[1] : undefined;
    if (node.type !== "ImportDeclaration" || module === undefined)
        return [];
    return node.specifiers.flatMap((specifier) => {
        const { local: { name: local } } = specifier;
        if (specifier.type === "ImportNamespaceSpecifier")
            return [{ local, module, name: undefined }];
        return specifier.type === "ImportSpecifier" && specifier.imported.type === "Identifier"
            ? [{ local, module, name: specifier.imported.name }]
            : [];
    });
})))();
export const usesModules = (node) => importsOf(programOf(node)).length > 0;
const declaredIn = /* @__PURE__ */ (() => Function.memoize((program) => {
    const all = new Map();
    for (const declarator of descendants(program)) {
        if (declarator.type !== "VariableDeclarator")
            continue;
        const { named, whole } = taken(declarator.id, declarator.id);
        const block = blockOf(declarator);
        for (const { key, local } of [...whole.map((local) => ({ key: undefined, local })), ...named]) {
            all.set(local, [...all.get(local) ?? [], { declarator, block, key }]);
        }
    }
    return all;
}))();
const declarationOf = (node) => declaredIn(programOf(node)).get(node.name)
    ?.filter(({ block, declarator }) => isInside(node, block) && !isInside(node, declarator))
    // Of the blocks around a node, the innermost starts last.
    .reduce((nearest, declared) => nearest === undefined || declared.block.range[0] >= nearest.block.range[0] ? declared : nearest, undefined);
const partOf = (module, name) => ({
    module,
    name,
    form: undefined,
    path: undefined,
    options: [],
    given: []
});
const memberOf = (part, key) => part?.module === "AutoGen" && part.name === "withInputs" && key !== undefined ? partOf("AutoGen", key) : undefined;
export const isText = (node) => node.type === "TemplateLiteral" || (node.type === "Literal" && Predicate.isString(node.value));
const isOptions = (node) => node.type === "ObjectExpression"
    || (node.type === "Identifier" && declarationOf(node)?.declarator.init?.type === "ObjectExpression");
const withArgument = (part, argument) => {
    if (isText(argument))
        return { ...part, path: argument };
    if (isOptions(argument))
        return { ...part, options: [argument, ...part.options] };
    return part.form === undefined ? { ...part, form: argument } : { ...part, path: argument };
};
export const isForm = (part) => part?.module === "Form" && part.name === "made";
/** `form.pipe(Form.withSave(…))` and `Form.withSave(form, …)`. */
const changed = (part, change) => {
    if (change?.name === "withDefaults")
        return { ...part, options: [...change.options, ...part.options] };
    return change?.module === "Form" ? { ...part, given: [...part.given, change.name] } : part;
};
const called = (part, call, seen) => {
    const [first] = call.arguments;
    if (part.module === "Form") {
        const form = first === undefined ? undefined : resolve(first, seen);
        if (part.name === "make")
            return { ...part, name: "made" };
        return form !== undefined && isForm(form) ? changed(form, part) : part;
    }
    if (part.name === "withInputs")
        return part;
    if (part.module === "Input" && part.name === "make")
        return partOf("Input", "made");
    if (part.name === "withDefaults") {
        const input = first === undefined || isOptions(first) ? undefined : resolve(first, seen);
        const defaults = { ...part, options: call.arguments.filter(isOptions) };
        return input === undefined ? defaults : changed(input, defaults);
    }
    return call.arguments.reduce(withArgument, part);
};
const resolve = (node, seen) => {
    // `const a = b(); const b = a()`
    if (seen.includes(node))
        return undefined;
    const next = [...seen, node];
    if (node.type === "Identifier") {
        const declared = declarationOf(node);
        if (declared !== undefined) {
            const { declarator: { init }, key } = declared;
            const part = init === null ? undefined : resolve(init, next);
            return key === undefined ? part : memberOf(part, key);
        }
        const imported = importsOf(programOf(node)).find(({ local }) => local === node.name);
        return imported?.name === undefined ? undefined : partOf(imported.module, imported.name);
    }
    if (node.type === "MemberExpression") {
        const { object } = node;
        const key = memberKey(object);
        const space = object.type === "Identifier"
            ? importsOf(programOf(node)).find(({ local, name }) => local === object.name && name === undefined)
            : undefined;
        if (space !== undefined)
            return key === undefined ? undefined : partOf(space.module, key);
        return memberOf(resolve(object, next), key);
    }
    if (node.type !== "CallExpression")
        return undefined;
    if (calledName(node) === "pipe") {
        const [first, ...rest] = node.callee.type === "MemberExpression"
            ? [node.callee.object, ...node.arguments]
            : node.arguments;
        const part = first === undefined ? undefined : resolve(first, next);
        return part && rest.map((argument) => resolve(argument, next)).reduce(changed, part);
    }
    const part = resolve(node.callee, next);
    return part && called(part, node, next);
};
/** What an expression is of the small modules, also through variables. */
export const partAt = (node) => usesModules(node) ? resolve(node, []) : undefined;
/** The component `Input.make((h, field) => …)` or `OmegaForm.renderer((h, field) => …)` draws with. */
export const isRenderer = (call) => {
    if (calledName(call) === "renderer")
        return true;
    const part = partAt(call.callee);
    return part?.module === "Input" && part.name === "make";
};
export const inputOptionsIn = (call) => partAt(call.callee)?.module === "Input" ? call.arguments.findLast(({ type }) => type === "ObjectExpression") : undefined;
