import { Effect, Predicate } from "effect";
import { Command } from "effect/ui";
import { ask } from "./form.js";
const unlocked = (model) => ({ model: { ...model, busy: false } });
/** A reset leaves it running: the server still refuses, whatever is in the form. */
export const Unlock = (until) => Command.make("OmegaForm.unlock", {}, () => Effect.as(until, ask(unlocked, undefined)));
/** What people do in a control names its field. The page can write there as well, and says so. */
export const isTyping = (value) => Predicate.hasProperty(value, "path") && !Predicate.hasProperty(value, "byPage");
/** A program can still write in a control that is disabled. */
export const closing = (through = (step) => step) => (step) => (model, value, form, props) => model.busy === "locked" && isTyping(value) ? { model } : through(step)(model, value, form, props);
/** Whether a refusal of the server locks the form: see `lockedUntil` of `Form.Rejected`. */
export const isLocked = (view) => 
// SAFETY: the view of every form has it.
view.model.busy === "locked";
