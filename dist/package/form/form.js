/** The smallest form: it starts from a schema, takes edits, and checks on submit. The rest a page names adds itself. */
import { Effect, Equal, Option, Result, Schema } from "effect";
import { Command, Component, Renderer, View } from "effect/ui";
import { Html } from "effect/ui/html";
import { memoize } from "effect/Function";
import { FormFocusInvalid } from "effect/ui/kit";
import { checkFor } from "../core/form/check.js";
import { start, write } from "../core/form/draft.js";
import { begin, changed, pathIn, pathsOf, wrongIn } from "../core/form/model.js";
import { LeavingKey } from "./unsaved.js";
export { changed, pathIn };
const lively = (form, { props, reads }) => form.live?.(form, props, reads) ?? form;
/** A form with what the parts on the page bring, each once. */
export const using = (form, page) => [...new Map(page.parts.map((part) => [part.kit.brings, part]))]
    .reduce((made, [brings, part]) => brings?.(made, part, page) ?? made, form);
/** A submit is a step too: the one of the form. An enum of `UiSchema` would bring its matching along. */
export const Message = /* @__PURE__ */ (() => Schema.TaggedStruct("Asked", {
    step: Schema.declare((_) => true),
    value: Schema.Unknown
}))();
// SAFETY: the form hands the value back to the step it came with.
export const ask = (step, value) => Message.make({ step: step, value });
// SAFETY: only inputs report.
const Reports = Schema.Any;
// SAFETY: only the form makes the value, and nothing reads it from outside the page.
const Shares = Schema.Any;
const keyOf = (name) => Component.sharedKey({
    // SAFETY: a name exists only in the types, where `make` has it.
    name: name,
    schema: Shares,
    message: Message,
    receives: ["Asked"],
    reports: Reports
});
/** Makes a component once for each form, so that inside another form it still reads its own. */
export const perForm = (make) => {
    const made = memoize(make);
    // SAFETY: a form and the form in its view both have it, and the types of a page don't say so.
    return (form) => made(form.form.key);
};
/** A step on a field, wherever its row is now. When the row is gone, so is what the step is about. */
export const within = (step) => (model, edit, form, props) => {
    const path = pathIn(model, edit.path);
    return path === undefined ? { model } : step(model, { ...edit, path }, form, props);
};
export const change = /* @__PURE__ */ /* @__PURE__ */ (() => within((model, { path, value }, form) => ({
    model: changed(form, model, write(form.ast, model.draft, path, value, form.choose), path)
})))();
export const leave = /* @__PURE__ */ /* @__PURE__ */ (() => within((model, { path }, form) => ({
    model: model.edited.includes(path)
        ? { ...model, checked: true, shown: pathsOf(wrongIn(form, model.draft, [...model.shown, path])) }
        : model
})))();
/** For what the types can't rule out. Better no page than a wrong value. */
export const stop = ({ name }, why) => {
    throw new Error(`OmegaForm ${name}: ${why}`);
};
export const Root = /* @__PURE__ */ (() => Html.ref("OmegaForm", "form"))();
/** It keeps the focus while the form saves, so it is never `disabled`. */
export const SubmitButton = /* @__PURE__ */ (() => Html.ref("OmegaForm.submit", "button"))();
/** Does something with an element of the form. No DOM in a test host. */
export const withElement = (name, ref, act) => Command.make(name, {}, () => Renderer.Refs.use((refs) => refs.lookup(ref)).pipe(Effect.map(Option.map((element) => "ownerDocument" in element && act(element))), Effect.as(Component.noop)));
/** Without a control to fix, people go to the first list with an error: a button can't be `aria-invalid`. */
const FocusList = /* @__PURE__ */ (() => withElement("OmegaForm.focusList", Root, (form) => {
    // SAFETY: the marks are on HTML elements only. The method comes from the prototype because a control called
    // `querySelector` would shadow it on the form.
    const first = (mark) => Element.prototype.querySelector.call(form, mark);
    if (first("[aria-invalid=true]") === null)
        first("[data-invalid]")?.focus();
}))();
/** What the parts on the page bring can change what a submit does. */
export const submitNow = (model, _, form, props) => form.submit(model, undefined, form, props);
export const toWrong = ({ summary }) => summary?.focus() ?? [FocusList.make(), FormFocusInvalid.make({ ref: Root })];
const submitted = (model, _, form) => Result.match(form.check(model.draft, true), {
    onSuccess: (value) => ({
        model: { ...model, submitted: true, checked: true, shown: [], edited: [] },
        submitted: { value }
    }),
    onFailure: (found) => ({
        model: { ...model, submitted: true, checked: true, shown: pathsOf(found) },
        run: toWrong(form)
    })
});
/** Until the code runs the browser submits the form itself, and its default, GET, writes the values in the address. */
const postedByDefault = (part) => View.wrapPart(part, (element) => 
// SAFETY: a builder's `attr` returns the same builder. HTML ignores the case of a name.
part(View.isElementBuilder(element) && Object.keys(element.elementAttrs).some((name) => name.toLowerCase() === "method")
    ? element
    : element.attr("method", "post")));
const Submitted = /* @__PURE__ */ (() => Schema.TaggedStruct("Submitted", { value: Schema.Unknown }))();
const asJson = /* @__PURE__ */ /* @__PURE__ */ (() => Schema.Json.annotate({ message: "It needs Form.withHydration" }))();
const component = (form) => Html.component({
    // SAFETY: a name exists only in the types, where `make` has it.
    name: form.name,
    props: Schema.Struct({ initial: Schema.optional(Schema.Unknown), ...form.props }),
    // SAFETY: only the way to the browser asks this schema, and it refuses what would arrive as something else.
    model: form.state ?? asJson,
    message: Message,
    events: Submitted,
    shares: {
        key: form.key,
        schema: Shares,
        value: ($) => {
            const now = lively(form, $);
            const used = using(now, { parts: $.collected, props: $.props, model: $.model });
            return { parts: $.collected, model: $.model, form: now, found: used.found($.model, used) };
        },
        receives: ["Asked"],
        collects: { schema: Reports }
    },
    reads: {
        ...form.reads,
        leaving: {
            provider: LeavingKey,
            optional: true,
            report: () => stop(form, "it needs Leaving.withQuestion"),
            ...form.leaving
        }
    },
    restore: false
}).make({
    onPropsChange: form.onProps,
    init: ($) => {
        if (form.say === undefined)
            stop(form, "it needs Form.withMessages");
        return form.begin($.props, form);
    },
    update: ($, message) => {
        // SAFETY: a step comes with the value it takes.
        const value = message.value;
        const now = using(lively(form, $), { parts: $.collected, props: $.props, model: $.model });
        const { model, run = [], submitted } = (now.through?.(message.step) ?? message.step)($.model, value, now, $.props);
        const next = $.set(model).run(...run);
        return submitted === undefined ? next : next.emit(Submitted.make(submitted));
    },
    parts: (p, model) => {
        const used = using(lively(form, p), { parts: p.collected, props: p.props, model });
        const submit = p.part("button", (b) => b.ref(SubmitButton).attrs({
            "data-omega-form": "submit",
            type: "submit",
            "aria-disabled": model.busy ? "true" : undefined,
            "data-loading": model.busy === true ? "" : undefined
        })
            // A field that is left can draw an error above the button and move it from under the pointer, and the click
            // is lost.
            .on("mousedown", () => undefined, { preventDefault: "always" })
            .on("click", (click) => used.onPress?.(click)));
        return {
            root: postedByDefault(p.part("form", (b) => b.ref(Root).attr("novalidate", "").on("submit", ask(submitNow, undefined))
                .on("focusout", (left) => form.onLeave?.(left)))),
            page: p,
            model,
            form: used,
            found: used.found(model, used),
            values: used.values?.(model.draft) ?? model.draft,
            isDirty: !Equal.equals(model.draft, model.baseline),
            submitted: model.submitted,
            saving: model.busy === true,
            submit: form.dress?.(submit, "submit") ?? submit
        };
    }
});
export const fromSpec = (form) => Object.assign(component(form), { form });
// SAFETY: the types of step 1, over the small form.
export const make = (name, schema) => madeOf(name, schema);
const madeOf = (name, schema) => fromSpec({
    name,
    key: keyOf(name),
    ast: schema.ast,
    check: checkFor(schema),
    begin: ({ initial }, { ast, open }) => {
        const given = open?.(initial) ?? initial;
        return begin(start(ast, given), given);
    },
    submit: submitted,
    found: ({ draft, shown }, form) => wrongIn(form, draft, shown)
});
