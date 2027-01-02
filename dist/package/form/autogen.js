import { Array as Arr, Console, Effect, Match, Predicate, Result, Schema } from "effect";
import { Command, Component } from "effect/ui";
import { Html } from "effect/ui/html";
import { isKept } from "../core/form/blank.js";
import { isGiven, madeUpIn, remembering } from "../core/form/missing.js";
import { pathsOf } from "../core/form/model.js";
import { leavesOut, outline } from "../core/form/outline.js";
import { kindAt, noteOf } from "../core/form/read.js";
import { contains, get, isRowKey, nameOf, parentOf, segments } from "../core/path.js";
import { asBranch, chosenAt, isBranch, isDrawable, kitsFor } from "./any.js";
import { marked } from "./classes.js";
import { perForm, pathIn, toWrong, using } from "./form.js";
import { callWith, kitProps, labelOf } from "./input.js";
import { partsOf as rowsOf } from "./rows.js";
import { sectionOf } from "./section.js";
const LogMissing = /* @__PURE__ */ (() => Command.make("OmegaForm.logMissing", { args: { form: Schema.String, names: Schema.Array(Schema.String) } }, ({ form, names }) => Effect.forEach(names, (name) => Console.error(`OmegaForm ${form}: "${name}" isn't on the page and nobody gave it a value. `
    + "Put it in `initial`, or give it a default in the schema"), { discard: true }).pipe(Effect.as(Component.noop))))();
const none = [];
/** The fields that each of them leaves out, that nobody draws and nobody gave a value. */
const missingWith = (parts) => {
    const all = parts.flatMap(({ generated }) => generated ?? []);
    const outs = all.map(leavesOut);
    const isOut = (name, ast) => outs.every((leaves) => leaves(name, ast));
    // Otherwise every edit of a valid form would walk the whole draft for nothing.
    if (!all.every(({ omit = none, pick }) => pick !== undefined || omit.length > 0))
        return () => none;
    return ({ ast, filled }, model) => {
        const kept = filled?.(model.draft).kept ?? new Map();
        const drawn = parts.flatMap(({ path }) => path === "" ? [] : pathIn(model, path) ?? []);
        return madeUpIn(ast, model.draft, isOut).filter((path) => !drawn.some((one) => contains(one, path)) && isKept(kept, path) && !isGiven(model, path));
    };
};
const marksOf = (paths) => Object.fromEntries(paths.map((path) => [path, true]));
/** A submit stops at a field that people can't see and that has no value. */
const brings = (form, _, { parts }) => {
    const missingIn = missingWith(parts);
    const reported = (model) => {
        const known = model.at["missing"];
        return known === undefined ? none : missingIn(form, model).filter((path) => path in known);
    };
    const submit = (model, value, now, props) => {
        if (model.busy)
            return { model };
        const missing = missingIn(form, model);
        const { gone, missing: _, ...at } = model.at;
        if (missing.length === 0) {
            const next = form.submit({ ...model, at }, value, now, props);
            if (next.submitted === undefined && !next.model.busy)
                return next;
            // Whatever goes out now was given: it can come back from the server as it is.
            const given = Object.fromEntries(madeUpIn(form.ast, next.model.draft, () => true).map((path) => [path, get(next.model.draft, path)]));
            return {
                ...next,
                model: { ...next.model, at: { ...next.model.at, given: { ...next.model.at["given"], ...given } } }
            };
        }
        const shown = Result.match(form.check(model.draft), { onSuccess: () => none, onFailure: pathsOf });
        const next = {
            model: {
                ...model,
                submitted: true,
                checked: true,
                shown,
                at: { ...at, ...(gone && { gone }), missing: marksOf(missing) }
            },
            run: [
                ...toWrong(now),
                LogMissing.make({ form: form.name, names: Arr.dedupe(missing.map(nameOf)) })
            ]
        };
        return next;
    };
    const settle = remembering(form.settle);
    return {
        ...form,
        submit,
        // One that comes back later waits for the next submit.
        settle: (ast, model, next, path) => {
            const settled = settle(ast, model, next, path);
            if (model.at["missing"] === undefined)
                return settled;
            const still = reported({ ...model, ...settled, edited: [...model.edited, path] });
            return { ...settled, at: { ...settled.at, missing: marksOf(still) } };
        },
        found: (model, now) => {
            const found = form.found(model, now);
            const more = reported(model).filter((path) => !found.some((one) => one.path === path));
            return [...found, ...more.map((path) => ({ path, issues: [] }))];
        },
        lacks: (model) => form.lacks?.(model) === true || missingIn(form, model).length > 0
    };
};
/** The label of the choice of a union at the root or in a row, where nothing else names it. */
export const branchLabelOf = ({ texts }, path, union) => texts?.(`general.fields.${nameOf(path)}`) ?? noteOf(union?.steps ?? [], "title") ?? "Type";
const generatorOf = /* @__PURE__ */ /* @__PURE__ */ (() => perForm((key) => Html.component({
    name: `${key.name}AutoGen`,
    props: Schema.Struct({
        generated: Schema.declare((_) => true),
        order: Schema.UndefinedOr(Schema.Array(Schema.String)),
        /** The names in `draw`. The functions stay in `view`. */
        drawn: Schema.Array(Schema.String)
    }),
    model: Schema.Null,
    message: Schema.declare((_) => true),
    reads: {
        form: {
            provider: key,
            report: (_model, { generated }, id) => ({
                path: "",
                id: id("rows"),
                kit: { brings, leavesOut },
                generated
            })
        }
    }
}).make({
    init: () => null,
    // SAFETY: its buttons only ask, they never submit.
    update: ($, message) => $.send(key, message),
    parts: (p) => {
        const { found, model, parts, ...shared } = p.reads.form;
        const form = using(shared.form, { parts, props: {}, model });
        // The summary links a list to the button that adds a row, and so does its title.
        const summary = form.summary ?? { id: p.id("rows"), focus: () => [] };
        const inside = { form: { ...form, summary }, found, model, page: p };
        return { inside, summary: summary.id, titleId: (path) => p.id("list-title", path) };
    }
})))();
const warned = /* @__PURE__ */ (() => new WeakMap())();
/** Once for each field of a form. */
const warn = ({ ast, name }, field) => {
    const said = warned.get(ast) ?? new Set();
    warned.set(ast, said);
    const text = `OmegaForm ${name}: AutoGen can't draw "${field}". Give it a function in \`draw\``;
    if (said.has(text))
        return;
    said.add(text);
    console.warn(text);
};
const drawingOf = (h, { inside, summary, titleId }, { all, drawn, outer }, labels, custom) => {
    const { form, model } = inside;
    const { ast } = form;
    const removeText = form.texts?.("form.remove_part") ?? "Remove";
    const at = (path) => pathIn(model, path) ?? path;
    const kindOfField = (path) => kindAt(ast, at(path), model.draft);
    const titleOf = (path) => noteOf(kindOfField(path)?.steps ?? [], "title");
    const labelAt = (path) => labels.get(nameOf(path)) ?? labelOf(form, at(path), kindOfField(path));
    // SAFETY: an input is the content of any view.
    const input = (kit, path, label) => callWith(kit, [{ form }, path, { label }], drawn);
    const tagLabel = (path) => {
        const union = parentOf(path);
        const given = labels.get(nameOf(path));
        if (given !== undefined)
            return given;
        // At the root and in a row, nothing else names it.
        return union === "" || isRowKey(segments(union).at(-1) ?? "")
            ? branchLabelOf(form, path, kindOfField(union))
            : labelAt(union);
    };
    const drawBlock = (block) => Match.value(block).pipe(Match.discriminatorsExhaustive("type")({
        field: ({ name, path }) => [input(all, path, labels.get(name))],
        tag: ({ path }) => [input(all, path, tagLabel(path))],
        custom: ({ name, path }) => [h.div.key(path).children(custom.get(name)?.(path))],
        undrawn: ({ name }) => {
            warn(form, name);
            return [];
        },
        absent: ({ path }) => {
            const label = labelAt(path);
            return [
                sectionOf(inside, path).add(h.button.key(path))
                    .children(form.texts?.("form.add_section", { label }) ?? `Add ${label}`)
            ];
        },
        section: ({ blocks, optional, path }) => {
            const parts = sectionOf(inside, path);
            const root = h.fieldset.key(path);
            return [
                (optional ? parts.root(root) : root.attrs(marked(form.classes ?? {}, "section"))).children(parts.title(h.legend).children(labelAt(path)), blocks.flatMap(drawBlock), optional ? parts.remove(h.button).children(removeText) : null)
            ];
        },
        list: ({ path, rows }) => {
            const label = labelAt(path);
            const parts = rowsOf(inside, path);
            return [
                h.div.key(path).children(h.p.attrs({ ...marked(form.classes ?? {}, "list-title"), id: titleId(path) }).children(label), Arr.zipWith(rows, parts.rows, ({ blocks, index, path, plain }, row) => {
                    const params = { label: titleOf(path) ?? label, row: index + 1 };
                    const title = form.texts?.("form.row_title", params) ?? `${params.label} ${params.row}`;
                    return row.root(h.fieldset).children(row.title(h.legend.attr("hidden", plain ? "" : undefined)).children(title), plain ? input(outer, path, title) : blocks.flatMap(drawBlock), row.remove(h.button).children(removeText));
                }), parts.error(h.p), parts.add(h.button.attr("aria-labelledby", `${summary}-${at(path)} ${titleId(path)}`))
                    .children(form.texts?.("form.add_row") ?? "Add another"))
            ];
        }
    }));
    return drawBlock;
};
const fieldsWith = (kit, drawn) => {
    const kits = { all: { ...kit, rows: "all" }, outer: { ...kit, rows: "outer" }, drawn };
    return (of, { draw = {}, labelMap = {}, omit, order, pick } = {}) => {
        const custom = new Map(Object.entries(draw).flatMap(([name, own]) => Predicate.isFunction(own) ? [[name, own]] : []));
        const labels = new Map(Object.entries(labelMap));
        // SAFETY: the elements are the ones of any view.
        const h = Html.tags;
        return generatorOf(of)(h, {
            // Two of them need a key each, and it has to last while the options change: no two pick the same field.
            key: pick === undefined ? "" : `pick ${pick[0]}`,
            props: { generated: { pick, omit, labels }, order, drawn: [...custom.keys()] },
            view: (parts) => {
                const { form, model } = parts.inside;
                const blocks = outline(form.ast, model, {
                    pick,
                    omit,
                    order,
                    drawn: new Set(custom.keys()),
                    drawable: isDrawable
                });
                return h.div(blocks.flatMap(drawingOf(h, parts, kits, labels, custom)));
            }
        });
    };
};
export const fieldsOf = (kit, drawn) => {
    const draw = fieldsWith(kit, drawn);
    // SAFETY: the types say what each function in `draw` gets, and what comes back.
    return (form, options) => draw(form, options);
};
const kit = /* @__PURE__ */ /* @__PURE__ */ (() => (() => kitsFor({})(undefined))())();
/**
 * Every field of a form, drawn as the schema says, with its sections, lists and unions. In a form with lists, also put
 * `Feedback.status`.
 *
 * A field left out by `omit` or `pick` is still saved. If it needs a value and nobody gives one, it stops the submit.
 *
 * **Example** (Most of it by itself)
 *
 * ```ts
 * AutoGen.fields(form, {
 *   omit: ["id"],
 *   labelMap: { "people.name": "Full name" },
 *   draw: { notes: (path) => Input.textarea(form, path) }
 * })
 * ```
 */
export const fields = /* @__PURE__ */ /* @__PURE__ */ (() => fieldsOf(kit))();
/* @__NO_SIDE_EFFECTS__ */
export const input = (...args) => callWith(kit, args);
const names = /* @__PURE__ */ (() => new Map([
    ["string", "text"],
    ["email", "email"],
    ["number", "number"],
    ["date", "date"],
    ["boolean", "checkbox"],
    ["radio", "radio"],
    ["checkboxes", "checkboxes"]
]))();
const pickedOf = /* @__PURE__ */ /* @__PURE__ */ (() => perForm((key) => Html.component({
    name: `${key.name}Picked`,
    props: Schema.Struct({
        ...kitProps,
        kit: Schema.declare((_) => true),
        path: Schema.String
    }),
    model: Schema.Null,
    message: Schema.Never,
    reads: {
        form: {
            provider: key,
            report: (_model, { kit, path }, id) => ({
                path: "",
                around: path,
                id: id("picked"),
                kit
            })
        }
    }
}).make({
    init: () => null,
    update: ($) => $.model,
    view: (h) => {
        const { kit: { inputs }, options, path } = h.props;
        const { form, model } = h.reads.form;
        const at = pathIn(model, path);
        // Its row is gone, and so will the field be on the next draw.
        if (at === undefined)
            return h.span();
        const name = names.get(chosenAt(form, model, at));
        // SAFETY: the types of `Inputs` say that it takes such a field.
        const own = ((name && inputs[name]) ?? input);
        return own({ form }, path, isBranch(at) ? { ...options, adjust: asBranch } : options);
    }
})))();
/**
 * The same two with other inputs, such as those of your design system. The schema still says which one a field gets.
 *
 * **Example** (A list to open instead of radio buttons)
 *
 * ```ts
 * export const Own = AutoGen.withInputs({
 *   text: Input.withDefaults(Input.text, { attrs: { class: "wide" } }),
 *   radio: Input.select
 * })
 *
 * // In a view.
 * Own.fields(form)
 * ```
 */
/* @__NO_SIDE_EFFECTS__ */
export const withInputs = (inputs) => {
    const picking = { ...kit, inputs };
    // SAFETY: it takes the props of an input, and its kit is always `picking`.
    const drawn = pickedOf;
    return {
        fields: fieldsOf(picking, drawn),
        input: (...args) => callWith(picking, args, drawn)
    };
};
