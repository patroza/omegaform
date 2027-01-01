import { Array as Arr, Effect, Option, pipe, Schema } from "effect";
import { Command, Component, Renderer, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { marked } from "./classes.js";
export const SummaryMessage = /* @__PURE__ */ (() => UiSchema.TaggedEnum({ ClickedField: { id: Schema.String } }))();
export const summaryWith = (classes) => (h, { entries, focus, general, title }) => h.div.attrs(marked(classes, "errors")).children(h.p.attrs(marked(classes, "errors-title")).children(title), general.map((message) => h.p.key(message).attrs(marked(classes, "errors-message")).children(message)), pipe(entries, Arr.map(({ id, label, message, path }) => h.li.key(path).children(pipe(Option.fromUndefinedOr(id), Option.match({
    onNone: () => h.span(label),
    onSome: (id) => h.a
        .attrs({ ...marked(classes, "errors-link"), href: `#${id}` })
        .on("click", focus(id), { preventDefault: true })
        .children(label)
})), " ", message)), Arr.match({
    onEmpty: () => null,
    onNonEmpty: (items) => h.ul.attrs(marked(classes, "errors-list")).children(items)
})));
export const Container = /* @__PURE__ */ (() => Html.ref("OmegaForm.errors", "div"))();
export const FocusControl = /* @__PURE__ */ (() => Command.make("OmegaForm.focusControl", { args: { id: Schema.String } }, ({ id }) => Renderer.Refs.use((refs) => refs.lookup(Container)).pipe(Effect.map(Option.map((summary) => {
    // No DOM in a test host.
    if (!("getRootNode" in summary))
        return;
    // SAFETY: the summary is on the page, so its root is the document or a shadow root.
    const page = summary.getRootNode();
    page.getElementById(id)?.focus();
})), Effect.as(Component.noop))))();
