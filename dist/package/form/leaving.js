import { Array as Arr, Context, Effect, Exit, Option, Schema, SchemaTransformation, Scope } from "effect";
import { Command, Component, Router, Subscription, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { LeavingKey } from "./unsaved.js";
const Unsaved = /* @__PURE__ */ (() => Schema.Struct({
    form: Schema.String,
    dirty: Schema.Boolean,
    saving: Schema.Boolean,
    refused: Schema.Boolean
}))();
const Close = /* @__PURE__ */ (() => Schema.TaggedStruct("Close", {}))();
/** Where people want to go: a navigation the router stopped, or out of the dialog. */
const Target = /* @__PURE__ */ (() => Schema.Union([Router.Attempt, Close]))();
const isClose = /* @__PURE__ */ (() => Schema.is(Close))();
/** The reports of all the forms in one. */
const Forms = /* @__PURE__ */ (() => Schema.Struct({
    dirty: Schema.Boolean,
    saving: Schema.Boolean,
    /** The forms whose last save was refused. */
    refused: Schema.Array(Schema.String)
}))();
// Sent as `null`: with a state that isn't JSON, the server would send none for all that is under `Leaving`.
const LastFocus = /* @__PURE__ */ (() => Schema.declare((_) => true, {
    toCodecJson: () => Schema.link()(Schema.Null, SchemaTransformation.transform({ decode: () => ({ element: undefined }), encode: () => null }))
}))();
const LeavingMessage = /* @__PURE__ */ (() => UiSchema.TaggedEnum({
    Reported: { unsaved: Forms },
    Asked: { target: Target },
    Went: {},
    Withdrawn: {},
    ClickedStay: {},
    ClickedDiscard: {},
    Superseded: {},
    DiscardedInside: {},
    DiscardedAbove: {}
}))();
const Events = /* @__PURE__ */ (() => UiSchema.TaggedEnum({ Closed: {}, Stayed: {} }))();
const Model = /* @__PURE__ */ (() => Schema.Struct({
    unsaved: Forms,
    target: Schema.UndefinedOr(Target),
    /** The forms refused before people wanted to leave: they know already. */
    known: Schema.Array(Schema.String),
    discarded: Schema.Finite,
    /** People chose to discard, and the forms haven't reset yet. */
    released: Schema.Boolean,
    last: LastFocus
}))();
const isHeld = ({ released, target, unsaved }) => !released && (unsaved.dirty || unsaved.saving || target !== undefined);
/** A newer link takes the place of the one that waits, but the dialog still has to close. */
const superseded = ({ target }, { closing }) => target === undefined || isClose(target) ? target : closing === true ? Close.make({}) : undefined;
const listen = (target, name, listener) => {
    // SAFETY: each caller names the event its listener takes.
    const heard = listener;
    return Effect.acquireRelease(Effect.sync(() => target.addEventListener(name, heard)), () => Effect.sync(() => target.removeEventListener(name, heard)));
};
const remember = (last, target) => {
    // Only the `<form>` of an OmegaForm has it: a question drawn in a `<form method="dialog">` doesn't count.
    if (target instanceof HTMLElement && target.closest("form[novalidate]") !== null)
        last.element = target;
};
/** The router tells a new link only to the last that holds: the others still wait for the one before. */
const holders = /* @__PURE__ */ (() => new Set())();
// The router is optional: an app without one can still lose a tab or a dialog. `direct`, because a Stream drops what
// waits in its queue when it stops: a page that navigates right after its save would stay where it is.
const hold = (last) => Subscription.direct("OmegaForm.leaving", undefined, undefined, (context, { emit }) => {
    const router = Context.getOption(context, Router.Router);
    const scope = Scope.makeUnsafe();
    const start = Effect.gen(function* () {
        if (Option.isSome(router)) {
            const holder = { router: router.value, forget: () => emit(LeavingMessage.Superseded()) };
            yield* Effect.acquireRelease(Effect.sync(() => holders.add(holder)), () => Effect.sync(() => holders.delete(holder)));
            yield* router.value.block("OmegaForm.leaving", (target) => {
                holders.forEach((other) => other !== holder && other.router === holder.router && other.forget());
                emit(LeavingMessage.Asked({ target }));
            });
        }
        // No DOM in a test host.
        if (!("document" in globalThis))
            return;
        remember(last, document.activeElement);
        yield* listen(document, "focusin", (event) => remember(last, event.composedPath()[0]));
        // With a router, it is `BrowserRouter` that warns, unless the app turned `warnOnUnload` off.
        if (Option.isNone(router)) {
            yield* listen(window, "beforeunload", (event) => event.preventDefault());
        }
    });
    Effect.runSync(Scope.provide(start, scope));
    return () => Effect.runSync(Scope.close(scope, Exit.void));
});
const Retry = /* @__PURE__ */ (() => Command.make("OmegaForm.retry", { args: { attempt: Router.Attempt } }, ({ attempt }) => Effect.serviceOption(Router.Router).pipe(Effect.flatMap(Option.match({
    onNone: () => Effect.void,
    onSome: (router) => router.retry(attempt)
})), Effect.as(LeavingMessage.Went()))))();
const frame = /* @__PURE__ */ (() => Effect.callback((resume) => {
    const id = requestAnimationFrame(() => resume(Effect.void));
    return Effect.sync(() => cancelAnimationFrame(id));
}))();
const FocusBack = /* @__PURE__ */ (() => Command.make("OmegaForm.focusBack", { args: { last: LastFocus } }, ({ last: { element } }) => Effect.gen(function* () {
    if (element === undefined)
        return;
    element.focus();
    if (element.matches(":focus"))
        return;
    // A modal keeps the page from the focus until it closes, and a frame later gives it back to its own opener.
    yield* frame;
    yield* frame;
    element.focus();
}).pipe(Effect.as(Component.noop))))();
/**
 * Keeps people from losing unsaved changes when they close the tab, follow a link or close a dialog. Put one in the
 * layout of the app, around the pages: it looks after every form in them, with one question. It draws nothing: the
 * question and its words are yours. A form with nothing to lose takes `askBeforeLeaving: false`.
 *
 * Links need the router of Effect UI. Without it, closing the tab and a dialog still work. For the tab the browser
 * asks, with its own words.
 *
 * A dialog with a form needs its own `Leaving`. To close it, set `closing` instead of closing it, then
 * listen: `Closed` when it can close, `Stayed` when people stay. On both set `closing` back to `false`.
 *
 * @example
 * ```ts
 * OmegaForm.Leaving(h, {
 *   view: ({ asking, discard, question, stay }) =>
 *     h.div(
 *       drawPage(h, route),
 *       asking
 *         ? question(h.div.attr("role", "alert")).children(
 *           h.p("Your changes aren't saved"),
 *           stay(h.button).children("Keep editing"),
 *           discard(h.button).children("Discard changes")
 *         )
 *         : null
 *     )
 * })
 * ```
 */
export const Leaving = /* @__PURE__ */ (() => Html.component({
    name: "OmegaFormLeaving",
    props: Schema.Struct({
        /** People asked to close the dialog that holds the forms. */
        closing: Schema.optional(Schema.Boolean)
    }),
    model: Model,
    message: LeavingMessage,
    events: Events,
    shares: {
        key: LeavingKey,
        schema: Schema.Finite,
        value: ({ model }) => model.discarded,
        receives: ["DiscardedInside"],
        collects: {
            schema: Unsaved,
            onChange: (forms) => LeavingMessage.Reported({
                unsaved: {
                    dirty: forms.some(({ dirty }) => dirty),
                    saving: forms.some(({ saving }) => saving),
                    refused: forms.flatMap(({ form, refused }) => refused ? [form] : [])
                }
            })
        }
    },
    reads: {
        above: { provider: LeavingKey, optional: true, onChange: () => LeavingMessage.DiscardedAbove() }
    },
    restore: false
}).make({
    init: () => ({
        unsaved: { dirty: false, saving: false, refused: [] },
        target: undefined,
        known: [],
        discarded: 0,
        released: false,
        last: { element: undefined }
    }),
    onPropsChange: (now, before) => {
        if (now.closing === before.closing)
            return undefined;
        return now.closing === true
            ? LeavingMessage.Asked({ target: Close.make({}) })
            : LeavingMessage.Withdrawn();
    },
    update: {
        Reported: ($, { unsaved }) => {
            const { target } = $.model;
            const known = Arr.intersection($.model.known, unsaved.refused);
            const next = { unsaved, known, released: false };
            if (target === undefined || unsaved.dirty || unsaved.saving || unsaved.refused.length > known.length) {
                return $.evolve(next);
            }
            const gone = $.evolve({ ...next, target: undefined });
            if (isClose(target))
                return gone.emit(Events.Closed());
            return gone.run(Retry.make({ attempt: target }));
        },
        Asked: ($, { target }) => {
            if (!isHeld($.model)) {
                return isClose(target) ? $.emit(Events.Closed()) : $.run(Retry.make({ attempt: target }));
            }
            const before = $.model.target;
            const known = before === undefined ? $.model.unsaved.refused : $.model.known;
            // A link that waits stays: once people go, the dialog closes too.
            if (isClose(target))
                return $.evolve({ target: before ?? target, known });
            return $.evolve({ target, known });
        },
        // Only now: a dialog that closes stops its commands, and the link with them.
        Went: ($) => $.props.closing === true && $.model.target === undefined ? $.emit(Events.Closed()) : $.model,
        Withdrawn: ($) => isClose($.model.target) ? $.evolve({ target: undefined }) : $.model,
        ClickedStay: ($) => $.evolve({ target: undefined }).run(FocusBack.make({ last: $.model.last })).emit(Events.Stayed()),
        ClickedDiscard: ($) => {
            const { discarded, target, unsaved } = $.model;
            // While a form saves, what people would discard may already be on the server.
            if (target === undefined || unsaved.saving)
                return $.model;
            const gone = $.evolve({ target: undefined, discarded: discarded + 1, released: true });
            if (isClose(target))
                return gone.emit(Events.Closed());
            // A link leaves the page under the dialog too: one answer for both.
            const both = $.reads.above === undefined ? gone : gone.send(LeavingKey, LeavingMessage.DiscardedInside());
            return both.run(Retry.make({ attempt: target }));
        },
        Superseded: ($) => $.evolve({ target: superseded($.model, $.props) }),
        DiscardedInside: ($) => {
            // While a form here saves, it holds the link itself, and asks if the save is refused.
            if ($.model.unsaved.saving)
                return $.model;
            const gone = $.evolve({ discarded: $.model.discarded + 1, released: true });
            return $.reads.above === undefined ? gone : gone.send(LeavingKey, LeavingMessage.DiscardedInside());
        },
        // The forms reset, and the link goes on once they have.
        DiscardedAbove: ($) => $.model.unsaved.saving ? $.model : $.evolve({ discarded: $.model.discarded + 1 })
    },
    subscriptions: ({ model }) => isHeld(model) ? [hold(model.last)] : [],
    parts: (p, { target, unsaved }) => ({
        asking: target !== undefined && !unsaved.saving,
        question: p.part("div", (b) => b.on("keydown", ({ key }) => key === "Escape" ? LeavingMessage.ClickedStay() : undefined, {
            preventDefault: true
        })),
        stay: p.part("button", (b) => b.attr("type", "button").on("click", LeavingMessage.ClickedStay())),
        discard: p.part("button", (b) => b.attr("type", "button").on("click", LeavingMessage.ClickedDiscard()))
    })
}))();
