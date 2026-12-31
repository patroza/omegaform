import { Effect } from "effect";
import { Command } from "effect/ui";
import { ask } from "./form.js";
const unlocked = (model) => ({ model: { ...model, busy: false } });
/** A reset leaves it running: the server still refuses, whatever is in the form. */
export const Unlock = (until) => Command.make("OmegaForm.unlock", {}, () => Effect.as(until, ask(unlocked, undefined)));
/** Whether a refusal of the server locks the form: see `lockedUntil` of `Form.Rejected`. */
export const isLocked = (view) => 
// SAFETY: the view of every form has it.
view.model.busy === "locked";
