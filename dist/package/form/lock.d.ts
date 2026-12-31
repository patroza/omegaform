import { Effect } from "effect";
import { Command } from "effect/ui";
import { type Step } from "./form.ts";
import type { InView } from "./types.ts";
/** A reset leaves it running: the server still refuses, whatever is in the form. */
export declare const Unlock: (until: Effect.Effect<void>) => Command.Factory<{}, {
    readonly _tag: "Asked";
    readonly step: Step<never, never>;
    readonly value: unknown;
}, false, never>;
/** Whether a refusal of the server locks the form: see `lockedUntil` of `Form.Rejected`. */
export declare const isLocked: <Name extends string, E, T>(view: InView<Name, E, T>) => boolean;
