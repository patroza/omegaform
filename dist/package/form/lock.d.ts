import { Effect } from "effect";
import { Command } from "effect/ui";
import { type Step } from "./form.ts";
import type { InView } from "./types.ts";
/** `switch`: the lock of a newer refusal takes the place of this one. */
export declare const Unlock: (until: Effect.Effect<void>) => Command.Factory<{}, {
    readonly _tag: "Asked";
    readonly step: Step<never, never>;
    readonly value: unknown;
}, false, never>;
/** Effect finds the command by its name. Without a lock it does nothing. */
export declare const endLock: Command.Interrupt;
/** Whether a refusal of the server locks the form: see `lockedUntil` of `Form.Rejected`. */
export declare const isLocked: <Name extends string, E, T>(view: InView<Name, E, T>) => boolean;
