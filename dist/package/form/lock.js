import { Effect } from "effect";
import { Command } from "effect/ui";
import { ask } from "./form.js";
const unlocked = (model) => ({ model: { ...model, busy: false } });
/** `switch`: the lock of a newer refusal takes the place of this one. */
export const Unlock = (until) => Command.make("OmegaForm.unlock", { mode: "switch" }, () => Effect.as(until, ask(unlocked, undefined)));
/** Effect finds the command by its name. Without a lock it does nothing. */
export const endLock = /* @__PURE__ */ /* @__PURE__ */ (() => Command.interrupt(/* @__PURE__ */ Unlock(Effect.void)))();
/** Whether a refusal of the server locks the form: see `lockedUntil` of `Form.Rejected`. */
export const isLocked = (view) => 
// SAFETY: the view of every form has it.
view.model.busy === "locked";
