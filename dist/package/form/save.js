import { Effect, Option } from "effect";
import { dual } from "effect/Function";
import { Command, Component, Renderer } from "effect/ui";
import { isEdited } from "../core/form/model.js";
import { ask, fromSpec, Root, SubmitButton, toWrong } from "./form.js";
import { endLock, Unlock } from "./lock.js";
import { leavingFirst } from "./press.js";
/** What the server refused, but not on a field that changed since. */
const refusals = (model) => Object.entries(model.at["refused"] ?? {}).flatMap(([path, all]) => 
// SAFETY: only `failed` writes here.
isEdited(model, path) ? [] : all.map((said) => ({ path, issues: [], said })));
/** What the state keeps while it saves: `sent`, and after a refusal: `refused`. A reset forgets both. */
const keeping = (model, busy, kept) => {
    const { refused: _, saving: __, ...at } = model.at;
    return { ...model, busy, at: { ...at, ...kept } };
};
const isSent = ({ at }) => at["saving"] !== undefined;
/** Moves the focus when the page lost it, or when `isDue`. */
const moveFocus = (isDue, move) => Effect.gen(function* () {
    const refs = yield* Renderer.Refs;
    const form = Option.getOrUndefined(yield* refs.lookup(Root));
    const button = Option.getOrUndefined(yield* refs.lookup(SubmitButton));
    if (form !== undefined && button !== undefined && "ownerDocument" in button) {
        const { activeElement, body } = button.ownerDocument;
        // SAFETY: the button is on the page, so its root is the document or a shadow root.
        const { activeElement: active } = button.getRootNode();
        if (activeElement === null || activeElement === body || isDue(form, active, button))
            return yield* move(button);
    }
    return Component.noop;
});
export const FocusSubmit = /* @__PURE__ */ (() => Command.make("OmegaForm.focusSubmit", {}, () => moveFocus((form, active) => active !== null && active.matches(":disabled") && Node.prototype.contains.call(form, active), (button) => Effect.sync(() => {
    button.focus();
    return Component.noop;
}))))();
const showing = (model, _, form) => ({ model, run: toWrong(form) });
/** Unless people moved on while it saved. */
const FocusRefused = /* @__PURE__ */ (() => Command.make("OmegaForm.focusRefused", {}, () => moveFocus((_, active, button) => active === button, () => Effect.succeed(ask(showing, undefined)))))();
const saved = { origin: { "": "saved" } };
export const answered = (model, result) => ({
    model: { ...keeping(model, false, isSent(model) ? saved : {}), baseline: isSent(model) ? model.at["saving"]?.["sent"] : model.baseline },
    submitted: { value: result }
});
const failed = (model, { errors, lockedUntil }) => {
    const run = [FocusRefused.make()];
    if (!isSent(model))
        return { model: keeping(model, false, {}), run };
    const refused = Object.fromEntries(Map.groupBy(errors, ({ path }) => path));
    return lockedUntil === undefined
        ? { model: keeping(model, false, { refused }), run }
        : { model: keeping(model, "locked", { refused }), run: [...run, Unlock(lockedUntil).make()] };
};
/** Saves the values once they are right. `Submitted` then has what the command answered. */
export const withSave = /* @__PURE__ */ (() => dual(2, ({ form }, save) => {
    const send = (model, value) => ({
        model,
        run: [
            // SAFETY: the types of `withSave` say that it takes what the form's schema makes.
            Command.match(save(value), {
                onSuccess: (result) => ask(answered, result),
                onFailure: (refusal) => ask(failed, refusal)
            })
        ]
    });
    // SAFETY: only what a submit does changes.
    return fromSpec(leavingFirst({
        ...form,
        onStart: [endLock],
        submit: (model, _, spec) => {
            if (model.busy)
                return { model };
            const { submitted, ...rest } = form.submit(model, undefined, spec);
            if (submitted === undefined)
                return rest;
            return {
                model: keeping(rest.model, true, { saving: { sent: rest.model.draft } }),
                run: [FocusSubmit.make().pipe(Command.map(() => ask(send, submitted.value)))]
            };
        },
        found: (model, spec) => [...form.found(model, spec), ...refusals(model)]
    }));
}))();
