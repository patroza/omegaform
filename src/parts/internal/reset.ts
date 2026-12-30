import type { View } from "effect/ui"
import { type Any, type State, type Step } from "./core.ts"
import { asks } from "../../form/form.ts"

const restarted = ({ session: { state } }: State) => ({
  shown: [],
  state: { ...state, draft: state.baseline, submitted: false, edited: [] }
})

export const restart: Step<undefined> = (state, _, { again }) => ({ model: again(state, restarted(state)) })

/**
 * A button that goes back to `initial`, or to the last saved values. Most forms are better without it: people press it
 * by mistake and lose their input.
 */
export const reset = (form: Any): View.Part<"button", []> =>
  form.own.part("button", (b) => b.attr("type", "button").on("click", asks(restart)))
