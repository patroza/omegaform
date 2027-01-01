import { Effect, Predicate } from "effect"
import { Command } from "effect/ui"
import { ask, type Inside, type Spec, type Step } from "./form.ts"
import type { InView } from "./types.ts"

const unlocked: Step<undefined> = (model) => ({ model: { ...model, busy: false } })

/** A reset leaves it running: the server still refuses, whatever is in the form. */
export const Unlock = (until: Effect.Effect<void>) =>
  Command.make("OmegaForm.unlock", {}, () => Effect.as(until, ask(unlocked, undefined)))

/** What people do in a control names its field. The page can write there as well, and says so. */
export const isTyping = <V>(value: V) => Predicate.hasProperty(value, "path") && !Predicate.hasProperty(value, "byPage")

/** A program can still write in a control that is disabled. */
export const closing = (through: Spec["through"] = (step) => step): Spec["through"] & {} => (step) =>
  (model, value, form, props) =>
    model.busy === "locked" && isTyping(value) ? { model } : through(step)(model, value, form, props)

/** Whether a refusal of the server locks the form: see `lockedUntil` of `Form.Rejected`. */
export const isLocked = <Name extends string, E, T>(view: InView<Name, E, T>): boolean =>
  // SAFETY: the view of every form has it.
  (view as typeof view & Inside).model.busy === "locked"
