import { Effect, Option } from "effect"
import { Command, Component, Renderer, type View } from "effect/ui"
import { Html } from "effect/ui/html"
import type { ErrorKey, Params } from "../core/trans.ts"
import {
  asks,
  type Focus,
  type Model,
  type Next,
  type Parts,
  type Plugin,
  Root,
  type Session,
  slot,
  type Step
} from "./form.ts"

export interface Rejection {
  readonly path: string
  /** What people read, unless `trans` has a text for `key`. */
  readonly message: string
  readonly key?: ErrorKey
  readonly params?: Params
}

interface Saving {
  readonly busy?: true
  /** What is being saved. A reset or a clear drops it: the answer is about a draft that is gone. */
  readonly sent?: Session["state"]
  /** The last save was refused, even without errors to show. */
  readonly refused?: true
  readonly rejected?: ReadonlyArray<Rejection>
}

const saving = slot<Saving>("saving")

export const isSaving = (model: Pick<Model, "more">): boolean => saving.of(model)?.busy === true
export const isRefused = (model: Pick<Model, "more">): boolean => saving.of(model)?.refused === true
export const rejectedIn = (model: Pick<Model, "more">): ReadonlyArray<Rejection> => saving.of(model)?.rejected ?? []

/** The reason of the refusal in `before` stays, but not on fields that now hold other values. */
export const keepReason = <M extends Pick<Model, "more">>(model: M, before: M): M => {
  const rejected = rejectedIn(before).filter(({ path }) => path === "")
  return saving.put(model, { ...saving.of(before), rejected })
}

export const withoutRejections = <M extends Pick<Model, "more">>(model: M): M => {
  const { rejected: _, ...kept } = saving.of(model) ?? {}
  return saving.put(model, kept)
}

const SubmitButton = Html.ref("OmegaForm.submit", "button")

interface Focused {
  readonly button: HTMLButtonElement
  readonly active: Element | null
  readonly lost: boolean
  readonly stranded: boolean
}

const focusOf = (form: HTMLFormElement, button: HTMLButtonElement): Focused => {
  // SAFETY: the button is on the page, so its root is the document or a shadow root.
  const root = button.getRootNode() as Document | ShadowRoot
  const { activeElement, body } = button.ownerDocument
  const active = root.activeElement
  return {
    button,
    active,
    lost: activeElement === null || activeElement === body,
    // On the form itself, a control called `contains` would shadow the method.
    stranded: active !== null && active.matches(":disabled") && Node.prototype.contains.call(form, active)
  }
}

const withFocus = (act: (focus: Focused) => Effect.Effect<unknown, never, Renderer.Refs>) =>
  Renderer.Refs.use((refs) => Effect.all({ form: refs.lookup(Root), button: refs.lookup(SubmitButton) })).pipe(
    Effect.flatMap(({ button, form }) =>
      Option.isSome(form) && Option.isSome(button) && "ownerDocument" in button.value
        ? act(focusOf(form.value, button.value))
        : Effect.void
    ),
    Effect.as(Component.noop)
  )

// The browser drops the focus of a field it disables.
export const FocusSubmit = Command.make("OmegaForm.focusSubmit", {}, () =>
  withFocus(({ button, lost, stranded }) => lost || stranded ? Effect.sync(() => button.focus()) : Effect.void))

/** Moves the focus after a refusal, unless people moved on while it saved. */
export const afterSave = (focus: Effect.Effect<unknown, never, Renderer.Refs>) =>
  withFocus(({ active, button, lost }) => lost || active === button ? focus : Effect.void)

interface Answer {
  readonly result: unknown
  /** What was sent, decoded. */
  readonly value: unknown
}

interface Refusal {
  readonly errors: ReadonlyArray<Rejection>
}

export interface SavingOptions<S extends Session, P, Rp, R> {
  readonly save: (value: never) => Command.Unmatched<unknown, Refusal, R, "Effect">
  /** What was sent is the new start of the form. */
  readonly saved: (session: S, sent: S["state"]) => S
  /** After a save. `isCurrent` is `false` when the form started again meanwhile. */
  readonly after?: Step<S, P, Rp, Answer & { readonly isCurrent: boolean }> | undefined
  /** After a refusal, before the focus moves. */
  readonly refused?: Step<S, P, Rp, ReadonlyArray<Rejection>> | undefined
  readonly focusRefused: (hasErrors: boolean, collected: ReadonlyArray<Rp>) => Focus
  /** Once the focus moved after a refusal. */
  readonly settled?: Step<S, P, Rp, undefined> | undefined
}

/** `save`: the form is busy until it answers, and what the server refuses shows on its fields. */
export const savingWith = <S extends Session, P, Rp, R>(
  { after, focusRefused, refused, save, saved, settled }: SavingOptions<S, P, Rp, R>
): Plugin<S, P, Rp, R> => {
  const answered: Step<S, P, Rp, Answer> = (model, { result, value }, around) => {
    const sent = saving.of(model)?.sent
    const session = sent === undefined ? model.session : saved(model.session, sent)
    const next = saving.put({ ...model, session }, {})
    return {
      model: after === undefined ? next : after(next, { result, value, isCurrent: sent !== undefined }, around).model,
      submitted: { value: result }
    }
  }
  const failed: Step<S, P, Rp, ReadonlyArray<Rejection>> = (model, errors, around) => {
    const isCurrent = saving.of(model)?.sent !== undefined
    const rejected = isCurrent ? errors : []
    const next = saving.put(model, isCurrent ? { refused: true, rejected } : {})
    const focus = focusRefused(rejected.length > 0, around.collected)
    return {
      model: refused === undefined ? next : refused(next, rejected, around).model,
      run: [settled === undefined ? focus : focus.pipe(Command.map(() => asks(settled)))]
    }
  }
  // Saves only now, so even an immediate refusal finds the focus on the button.
  const send = (model: Model<S>, { value }: { readonly value: unknown }): Next<S, R> => ({
    model,
    run: [
      // SAFETY: only a submit asks for this, with a decoded value.
      Command.match(save(value as never), {
        onSuccess: (result) => asks(answered, { result, value }),
        onFailure: ({ errors }) => asks(failed, errors)
      })
    ]
  })
  return {
    name: saving.name,
    // A save goes on when the form starts again.
    begin: (_, before) => before !== undefined && isSaving({ more: before }) ? { busy: true } : undefined,
    submit: (next) => (model, around) => {
      if (isSaving(model)) return { model }
      const { submitted, ...rest } = next(model, around)
      if (submitted === undefined) return rest
      return {
        model: saving.put(rest.model, { busy: true, sent: rest.model.session.state }),
        run: [...rest.run ?? [], FocusSubmit.make().pipe(Command.map(() => asks(send, submitted)))]
      }
    }
  }
}

/** The errors a form starts with, when the browser posted it and the server refused it. */
export const refusedBefore = <S extends Session, P, Rp, R = never>(
  rejected: (props: P) => ReadonlyArray<Rejection>,
  plugin?: Plugin<S, P, Rp, R>
): Plugin<S, P, Rp, R> => ({
  ...plugin,
  name: saving.name,
  begin: (props, before) => {
    if (before !== undefined) return plugin?.begin?.(props, before)
    const found = rejected(props)
    return found.length === 0 ? undefined : { rejected: found }
  }
})

/** The submit button. It keeps the focus while saving, so it is never `disabled`. */
export const submitPart = (
  p: Pick<Parts<unknown>, "part">,
  isBusy: boolean,
  mark: Readonly<Record<string, string | undefined>> = {}
): View.Part<"button", []> =>
  p.part("button", (b) =>
    b.ref(SubmitButton).attrs({
      ...mark,
      type: "submit",
      "aria-disabled": isBusy ? "true" : undefined,
      "data-loading": isBusy ? "" : undefined
    }))
