import { Effect, Equal, Option } from "effect"
import { Command, Renderer } from "effect/ui"
import {
  type Around,
  asks,
  isDirty,
  type Message,
  type Model,
  type Plugin,
  Root,
  type Session,
  slot,
  type Step
} from "./form.ts"
import { isSaving, keepReason, type Rejection, type SavingOptions } from "./saving.ts"

interface Following {
  /** When an `initial` came that the form hasn't taken yet. */
  readonly newer?: "before the save" | "while saving" | undefined
  /** People wrote in a control and are still in it. The same value may be another text, which the form can't see. */
  readonly typing?: boolean
  /** The form moves the focus itself, to what a save was refused for. */
  readonly movingFocus?: boolean
}

const following = slot<Following>("follow")

/** Whether an `initial` waits. A reset then starts from it. */
export const isWaiting = (model: Pick<Model, "more">): boolean => following.of(model)?.newer !== undefined

// Another window or tab sends `focusout` too, and leaves the focus of the page where it was.
const IsGone = Command.make("OmegaForm.isGone", {}, () =>
  Renderer.Refs.use((refs) => refs.lookup(Root)).pipe(
    Effect.map(Option.match({
      onNone: () => true,
      onSome: (form) => {
        // No DOM in a test host.
        if (!("getRootNode" in form)) return true
        // SAFETY: the form is on the page, so its root is the document or a shadow root.
        const { activeElement } = form.getRootNode() as Document | ShadowRoot
        return activeElement === null || !Node.prototype.contains.call(form, activeElement)
      }
    }))
  ))

interface HasInitial {
  readonly initial?: unknown
}

interface Answer {
  readonly result: unknown
  readonly value: unknown
}

export interface FollowOptions<S extends Session> {
  readonly restart: (session: S, start: { readonly initial?: unknown }) => S
  readonly isBaseline: (session: S, start: { readonly initial?: unknown }) => boolean
  readonly isStart: (session: S, start: { readonly initial?: unknown }) => boolean
  /** What `save` answered as the new `initial`, or `undefined`. */
  readonly answer?: ((answer: Answer) => HasInitial["initial"]) | undefined
}

/** Starts again when `initial` changes, as soon as nothing is unsaved and nobody is writing. */
export const followWith = <S extends Session, P extends HasInitial, Rp>(
  { answer, isBaseline, isStart, restart }: FollowOptions<S>
) => {
  type Seen = Around<S, P, Rp>
  const put = (model: Model<S>, change: Following): Model<S> =>
    following.put(model, { ...following.of(model), ...change })

  /** Takes the newest `initial` when nothing is unsaved and nobody is writing. */
  const settled = (model: Model<S>, { again, props }: Seen): Model<S> => {
    const { newer, typing = false } = following.of(model) ?? {}
    if (newer === undefined) return model
    if (typing || isDirty(model)) return put(model, { newer: "before the save" })
    return keepReason(again(model, restart(model.session, props)), model)
  }

  const left: Step<S, P, Rp, boolean> = (model, isGone, around) => {
    const { movingFocus = false } = following.of(model) ?? {}
    if (!isGone || isSaving(model) || movingFocus) return { model }
    return { model: settled(put(model, { typing: false }), around) }
  }

  // In another window or tab, people are still in the control: they come back to it.
  const lostFocus: Step<S, P, Rp, undefined> = (model) => {
    const { newer, typing = false } = following.of(model) ?? {}
    return typing || newer !== undefined
      ? { model, run: [IsGone.make().pipe(Command.map((isGone) => asks(left, isGone)))] }
      : { model }
  }

  const changedInitial: Step<S, P, Rp, undefined> = (model, _, around) => {
    const { again, props } = around
    const { session } = model
    // A page that read the values before the save says nothing new.
    if (isSaving(model)) {
      return { model: put(model, { newer: isBaseline(session, props) ? undefined : "while saving" }) }
    }
    if (isStart(session, props)) return { model: put(model, { newer: undefined }) }
    const { typing = false } = following.of(model) ?? {}
    return {
      model: typing || isDirty(model)
        ? put(model, { newer: "before the save" })
        : again(model, restart(session, props))
    }
  }

  const plugin: Plugin<S, P, Rp> = (self) => ({
    ...self,
    again: (before) => {
      const more = self.again(before)
      return following.of({ more: before })?.movingFocus === true
        ? following.put({ more }, { movingFocus: true }).more
        : more
    },
    edited: (before, edit, around) => {
      const model = self.edited(before, edit, around)
      const next = edit.typed === true ? put(model, { typing: true }) : model
      return isSaving(model) ? next : settled(next, around)
    }
  })

  const saving: Pick<SavingOptions<S, P, Rp, never>, "after" | "refused" | "settled"> = {
    after: (model, { isCurrent, ...sent }, around) => {
      const { newer } = following.of(model) ?? {}
      // One from before the save lacks what people saved.
      const next = put(model, { newer: newer === "while saving" ? newer : undefined, typing: false })
      // An `initial` that came meanwhile may be newer than the answer, and an edit made meanwhile stays.
      const initial = isCurrent ? answer?.(sent) : undefined
      return {
        model: initial === undefined || newer === "while saving" || isDirty(next)
          ? settled(next, around)
          : around.again(next, restart(next.session, { initial }))
      }
    },
    refused: (model, errors: ReadonlyArray<Rejection>, around) => {
      // The error of a field is about the value people sent, so that value waits until they leave.
      const { typing = false } = following.of(model) ?? {}
      const next = put(model, { typing: typing || errors.some(({ path }) => path !== "") })
      return { model: put(settled(next, around), { movingFocus: true }) }
    },
    settled: (model) => ({ model: put(model, { movingFocus: false }) })
  }

  return {
    plugin,
    saving,
    changed: (props: P, previous: P): Message | undefined =>
      Equal.equals(props.initial, previous.initial) ? undefined : asks(changedInitial),
    // The form waits until now for people who undid their edits by hand, or wrote the same value in another way, so
    // no text changes under their fingers. A save, and its refusal, take the focus away without them.
    left: ({ within }: { readonly within: boolean }): Message => within ? asks(left, true) : asks(lostFocus)
  }
}
