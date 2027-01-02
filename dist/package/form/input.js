import { Pipeable, Predicate, Schema, SchemaAST as AST } from "effect";
import { Html } from "effect/ui/html";
import { get, isIndex, segments } from "../core/path.js";
import { ask, change, leave, pathIn, perForm, stop } from "./form.js";
import { isDate } from "../core/form/draft.js";
import { endOf, isOwn, isRequired, kindOf, noteOf, placesAt } from "../core/form/read.js";
import { typing } from "./attrs.js";
import { marked } from "./classes.js";
/** `firstName` becomes `First name`. */
const readable = (name) => name.replace(/([A-Z])/g, " $1").trim().toLowerCase().replace(/^./, (first) => first.toUpperCase());
export const labelOf = (form, path, kind) => {
    const names = segments(path).filter((key) => !isIndex(key));
    return form.texts?.(`general.fields.${names.join(".")}`)
        ?? noteOf(kind?.steps ?? [], "title")
        ?? readable(names.findLast((name, at) => at === 0 || name !== "_tag") ?? "");
};
export const lineOf = (h, { classes, id, says }, name) => says[name] === undefined ? null : h.p.attrs({ ...marked(classes, name), id: `${id}-${name}` }).children(says[name]);
export const nameOf = (h, { classes, id, label }, optional) => h.label.attrs({ ...marked(classes, "label"), id: `${id}-label`, for: id }).children(label, optional);
export const wrap = (h, field, control) => h.div.attrs(marked(field.classes, "field")).children(nameOf(h, field, field.required ? null : ` (${field.form.texts?.("form.optional") ?? "optional"})`), lineOf(h, field, "hint"), h.div.children(control), lineOf(h, field, "error"), lineOf(h, field, "tip"));
export const kitProps = {
    kit: Schema.declare((_) => true),
    options: Schema.declare((_) => true)
};
const inputOf = /* @__PURE__ */ /* @__PURE__ */ (() => perForm((key) => {
    const Control = Html.component({
        name: `${key.name}Control`,
        props: Schema.Struct({ ...kitProps, about: Schema.declare((_) => true) }),
        model: Schema.Null,
        message: Schema.declare((_) => true)
    }).make({
        init: () => null,
        // SAFETY: a control only asks, it never submits.
        update: ($, message) => $.send(key, message),
        view: (h) => {
            const { about, kit, options } = h.props;
            const { busy, form, id, path, required, says, target } = about;
            const own = Object.entries(options.attrs ?? {}).map(([name, value]) => [name.toLowerCase(), value]);
            const { "aria-describedby": more, id: _id, name: _name, value: _value, ...given } = Object.fromEntries(own);
            const attrs = {
                id,
                name: path,
                disabled: busy ? "" : undefined,
                "aria-required": required ? "true" : undefined,
                "aria-invalid": says.error ? "true" : undefined,
                "aria-describedby": Object.entries(says)
                    .flatMap(([name, text]) => text ? [`${id}-${name}`] : []).concat(more ?? []).join(" ") || undefined,
                ...given
            };
            const field = {
                ...about,
                classes: form.classes ?? {},
                given: options,
                attrs,
                change: (value) => ask(change, { path: target, value }),
                ask,
                text: (key, params) => form.texts?.(key, params, kit.words),
                blur: () => options.validateOnBlur === true ? ask(leave, { path: target }) : undefined,
                control: (builder) => builder.attrs(attrs),
                wrap: (control, { labelBeside = false } = {}) => (form.wrap ?? kit.wrap ?? wrap)(h, field, control, labelBeside)
            };
            return form.draw?.(kit, h, field) ?? kit.draw(h, field);
        }
    });
    return Html.component({
        name: `${key.name}Input`,
        props: Schema.Struct({ ...kitProps, path: Schema.String }),
        model: Schema.Null,
        message: Schema.Never,
        reads: {
            form: {
                provider: key,
                report: (_model, { kit, options, path }, id) => ({
                    path,
                    label: options.label,
                    id: id("control"),
                    kit
                })
            }
        }
    }).make({
        init: () => null,
        update: ($) => $.model,
        view: (h) => {
            const { kit, options } = h.props;
            const { form, found, model } = h.reads.form;
            const path = pathIn(model, h.props.path);
            // Its row is gone, and so will the field be on the next draw.
            if (path === undefined)
                return h.span();
            const [place] = placesAt(form.ast, path, model.draft);
            const kind = place && kindOf(place);
            if (form.open === undefined && kind?.leaves.flat().some((step) => isOwn(step, "Redacted")) === true) {
                stop(form, `"${path}" needs Form.withSecrets`);
            }
            const issue = found.find((one) => one.path === path);
            return Control(h, {
                props: {
                    kit,
                    options,
                    about: {
                        form,
                        path,
                        target: h.props.path,
                        kind,
                        value: get(model.draft, path),
                        kept: kit.keeps?.map((name) => model.at[name]?.[path]),
                        more: kit.more?.(form, model, path, found),
                        busy: model.busy,
                        id: h.id("control"),
                        label: options.label ?? labelOf(form, path, kind),
                        // The error is always on the page: screen readers announce what changes in an element already there.
                        says: {
                            hint: options.hint,
                            error: issue ? form.say?.(issue, model, form, kit.words) : "",
                            tip: options.tip
                        },
                        required: options.required ?? kit.required?.(form, model, path)
                            ?? (place !== undefined && isRequired(place))
                    }
                }
            });
        }
    });
}))();
const over = (defaults = {}, given = {}) => ({
    ...defaults,
    ...given,
    attrs: { ...defaults.attrs, ...given.attrs }
});
/** `componentOf` draws the field, when it isn't the input itself. */
export const callWith = (kit, args, componentOf = inputOf) => {
    // SAFETY: the types of `Input` say what comes at each place, and what comes back.
    const [first, second, third] = args;
    const drawn = (field, options = {}) => {
        const path = kit.at?.(field) ?? field;
        // SAFETY: the elements are the ones of any view.
        return componentOf(first)(Html.tags, { key: path, props: { path, kit, options } });
    };
    const input = Predicate.isString(first)
        ? (form) => callWith(kit, [form, first, second], componentOf)
        : Predicate.isString(second)
            ? drawn(second, third)
            : Object.assign((path, options) => drawn(path, over(second, options)), Pipeable.Prototype);
    // SAFETY: and they say what comes back.
    return input;
};
/** Whether the schema has plain text there. A date written as text needs the input that knows its days. */
const isText = (kind) => kind === undefined || kind.leaves.some((leaf) => AST.isString(endOf(leaf)) && !leaf.some(isDate));
export const typed = ({ change, form, kind, path, value }) => {
    if (!isText(kind))
        stop(form, `"${path}" needs its own input`);
    return {
        text: Predicate.isString(value) ? value : "",
        // Also for `change`, the only event of some programs that fill a page. When people leave a field it says what the
        // form holds, which is no edit. An emptied text says nothing, also where a branch of a union has `""` as a choice.
        onInput: ({ value }) => change(value === "" ? undefined : value)
    };
};
export const drawText = (type, own) => (h, field) => {
    const { onInput, text } = typed(field);
    return field.wrap(field.control(h.input.attrs({ ...marked(field.classes, "input"), type, ...own }))
        .value(text)
        .on("input", onInput)
        .on("change", onInput)
        .on("blur", field.blur));
};
export const textKit = { draw: /* @__PURE__ */ drawText("text", typing) };
/**
 * A text in one line. Use `Input.email` for an email address: this one takes such a field too, but it has no autofill,
 * and only says "Enter a valid value" when the address is wrong.
 */
/* @__NO_SIDE_EFFECTS__ */
export const text = (...args) => callWith(textKit, args);
export const passwordKit = { draw: /* @__PURE__ */ drawText("password", typing), mark: "secret" };
/* @__NO_SIDE_EFFECTS__ */
export const password = (...args) => callWith(passwordKit, args);
const extended = (self, defaults) => Object.assign((...args) => {
    // The options come last: after a path, after a form, or after both.
    const at = Predicate.isString(args[1]) ? 2 : 1;
    // SAFETY: the types of the input say that its options are at this place.
    return self(...args.slice(0, at), over(defaults, args[at]));
}, Pipeable.Prototype);
/**
 * The same input with other defaults, for any form or for one. The given input stays as it is. What comes later wins:
 * the call, then the last defaults, then the ones before. `attrs` merge one by one.
 *
 * **Example** (More from one input)
 *
 * ```ts
 * const text = Input.text(SupplierForm, { validateOnBlur: true })
 * const requiredText = Input.withDefaults(text, { required: true })
 * ```
 *
 * @category combinators
 */
/* @__NO_SIDE_EFFECTS__ */
export const withDefaults = (...args) => {
    // SAFETY: the types say that the input comes first when there are two.
    const [first, second] = args;
    const input = args.length === 2 ? extended(first, second) : (self) => extended(self, first);
    // SAFETY: an extended input takes what the given one takes, and gives the same.
    return input;
};
