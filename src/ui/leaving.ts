import { Array as Arr, Context, Effect, Exit, Option, Schema, SchemaTransformation, Scope } from "effect"
import { Command, Component, Router, Subscription, UiSchema, type View } from "effect/ui"
import { Html } from "effect/ui/html"
import { LeavingInside, LeavingKey, Unsaved } from "./unsaved.ts"

const Close = Schema.TaggedStruct("Close", {})

/** Where people want to go: a navigation the router stopped, or out of the dialog. */
const Target = Schema.Union([Router.Attempt, Close])

const isClose = Schema.is(Close)

/** The last control focused in a form. A cell: in the model, every focus would draw the page again. */
interface LastFocus {
  element: HTMLElement | undefined
}

// Sent as `null`: a state that isn't JSON would make the browser build all that is under `Leaving` again.
const LastFocus = Schema.declare((_): _ is LastFocus => true, {
  toCodecJson: () =>
    Schema.link<LastFocus>()(
      Schema.Null,
      SchemaTransformation.transform({ decode: (): LastFocus => ({ element: undefined }), encode: () => null })
    )
})

/** What all the forms report, together. */
const Together = Schema.Struct({ ...Unsaved.fields, refused: Schema.Array(Schema.String) })

const LeavingMessage = UiSchema.TaggedEnum({
  Reported: { unsaved: Together },
  Asked: { target: Target },
  Withdrawn: {},
  ClickedStay: {},
  ClickedDiscard: {},
  DiscardedInside: {},
  DiscardedAbove: {}
})

const Events = UiSchema.TaggedEnum({ Closed: {}, Stayed: {} })

const Model = Schema.Struct({
  unsaved: Together,
  target: Schema.UndefinedOr(Target),
  /** The forms refused before people wanted to leave, and not saved again since: nobody waits for those. */
  refusedBefore: Schema.Array(Schema.String),
  discarded: Schema.Finite,
  last: LastFocus
})

const isHeld = ({ target, unsaved }: typeof Model.Type) => unsaved.dirty || unsaved.saving || target !== undefined

const listen = <E extends Event>(target: EventTarget, name: string, listener: (event: E) => void) => {
  // SAFETY: each caller names the event its listener takes.
  const heard = listener as EventListener
  return Effect.acquireRelease(
    Effect.sync(() => target.addEventListener(name, heard)),
    () => Effect.sync(() => target.removeEventListener(name, heard))
  )
}

const remember = (last: LastFocus, target: EventTarget | null | undefined) => {
  // A question drawn in a `<form method="dialog">` doesn't count.
  if (target instanceof HTMLElement && target.closest("form:not([method=dialog])") !== null) last.element = target
}

// The router is optional: an app without one can still lose a tab or a dialog. `direct`, because a Stream drops what
// waits in its queue when it stops: a page that navigates right after its save would stay where it is.
const hold = (last: LastFocus) =>
  Subscription.direct<undefined, typeof LeavingMessage.Type>(
    "OmegaForm.leaving",
    undefined,
    undefined,
    (context, { emit }) => {
      const router = Context.getOption(context, Router.Router)
      const scope = Scope.makeUnsafe()
      const start = Effect.gen(function*() {
        if (Option.isSome(router)) {
          yield* router.value.block("OmegaForm.leaving", (target) => emit(LeavingMessage.Asked({ target })))
        }
        // No DOM in a test host.
        if (!("document" in globalThis)) return
        remember(last, document.activeElement)
        yield* listen<FocusEvent>(document, "focusin", (event) => remember(last, event.composedPath()[0]))
        // With a router, it is `BrowserRouter` that warns, unless the app turned `warnOnUnload` off.
        if (Option.isNone(router)) {
          yield* listen<BeforeUnloadEvent>(window, "beforeunload", (event) => event.preventDefault())
        }
      })
      Effect.runSync(Scope.provide(start, scope))
      return () => Effect.runSync(Scope.close(scope, Exit.void))
    }
  )

const Retry = Command.make(
  "OmegaForm.retry",
  { args: { attempt: Router.Attempt } },
  ({ attempt }) =>
    Effect.serviceOption(Router.Router).pipe(
      Effect.flatMap(Option.match({
        onNone: () => Effect.void,
        onSome: (router) => router.retry(attempt)
      })),
      Effect.as(Component.noop)
    )
)

const frame = Effect.callback<void>((resume) => {
  const id = requestAnimationFrame(() => resume(Effect.void))
  return Effect.sync(() => cancelAnimationFrame(id))
})

const FocusBack = Command.make(
  "OmegaForm.focusBack",
  { args: { last: LastFocus } },
  ({ last: { element } }) =>
    Effect.gen(function*() {
      if (element === undefined) return
      element.focus()
      if (element.matches(":focus")) return
      // A modal keeps the page from the focus until it closes, and a frame later gives it back to its own opener.
      yield* frame
      yield* frame
      element.focus()
    }).pipe(Effect.as(Component.noop))
)

export type LeavingParts = {
  /** Someone wants to leave and would lose changes: draw your question. It stays `false` while a form is saving. */
  readonly asking: boolean
  /** Put it around the question, or on it: Escape stays. */
  readonly question: View.Part<"div", []>
  /** The button that stays: `stay(h.button).children("Keep editing")`. The focus goes back to the form. */
  readonly stay: View.Part<"button", []>
  /** The button that resets the forms and goes on to where people wanted, once all of them are clean. */
  readonly discard: View.Part<"button", []>
}

/**
 * Keeps people from losing unsaved changes when they close the tab, follow a link or close a dialog. Put one in the
 * layout of the app, around the pages: it looks after every form in them, with one question. It draws nothing: the
 * question and its words are yours. A form with nothing to lose takes `askBeforeLeaving: false`.
 *
 * Draw the pages in the `view` itself: `Leaving` doesn't hear the forms in a slot, such as `h.slots.page`.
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
export const Leaving = Html.component({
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
      onChange: (forms) =>
        LeavingMessage.Reported({
          unsaved: {
            dirty: forms.some(({ dirty }) => dirty),
            saving: forms.some(({ saving }) => saving),
            refused: forms.flatMap(({ refused }) => refused ?? [])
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
    refusedBefore: [],
    discarded: 0,
    last: { element: undefined }
  }),
  onPropsChange: (now, before) => {
    if (now.closing === before.closing) return undefined
    return now.closing === true
      ? LeavingMessage.Asked({ target: Close.make({}) })
      : LeavingMessage.Withdrawn()
  },
  update: {
    Reported: ($, { unsaved }) => {
      const { target } = $.model
      const refusedBefore = Arr.intersection($.model.refusedBefore, unsaved.refused)
      const refused = unsaved.refused.length > refusedBefore.length
      if (target === undefined || unsaved.dirty || unsaved.saving || refused) {
        return $.evolve({ unsaved, refusedBefore })
      }
      const gone = $.evolve({ unsaved, target: undefined })
      return isClose(target) ? gone.emit(Events.Closed()) : gone.run(Retry.make({ attempt: target }))
    },
    Asked: ($, { target }) => {
      const { refusedBefore, target: waiting, unsaved } = $.model
      // Another link while they wait: what was refused meanwhile still counts.
      if (isHeld($.model)) {
        return $.evolve({ target, refusedBefore: waiting === undefined ? unsaved.refused : refusedBefore })
      }
      return isClose(target) ? $.emit(Events.Closed()) : $.run(Retry.make({ attempt: target }))
    },
    Withdrawn: ($) => isClose($.model.target) ? $.evolve({ target: undefined }) : $.model,
    ClickedStay: ($) =>
      $.evolve({ target: undefined }).run(FocusBack.make({ last: $.model.last })).emit(Events.Stayed()),
    // The target stays until every form reports that it is clean. One that can't leaves the question where it is.
    ClickedDiscard: ($) => {
      const { discarded, target, unsaved } = $.model
      if (target === undefined || unsaved.saving) return $.model
      // A link leaves the page under the dialog too: one answer for both, and it comes back down from the top.
      return isClose(target) || $.reads.above === undefined
        ? $.evolve({ discarded: discarded + 1 })
        : $.send(LeavingKey, LeavingInside.DiscardedInside())
    },
    DiscardedInside: ($) =>
      $.reads.above === undefined
        ? $.evolve({ discarded: $.model.discarded + 1 })
        : $.send(LeavingKey, LeavingInside.DiscardedInside()),
    DiscardedAbove: ($) => $.evolve({ discarded: $.model.discarded + 1 })
  },
  subscriptions: ({ model }) => isHeld(model) ? [hold(model.last)] : [],
  parts: (p, { target, unsaved }): LeavingParts => ({
    asking: target !== undefined && !unsaved.saving,
    question: p.part("div", (b) =>
      b.on("keydown", ({ key }) => key === "Escape" ? LeavingMessage.ClickedStay() : undefined, {
        preventDefault: true
      })),
    stay: p.part("button", (b) => b.attr("type", "button").on("click", LeavingMessage.ClickedStay())),
    discard: p.part("button", (b) => b.attr("type", "button").on("click", LeavingMessage.ClickedDiscard()))
  })
})
