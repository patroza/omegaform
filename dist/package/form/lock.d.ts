import { Effect } from "effect";
import { Command } from "effect/ui";
import { type Spec, type Step } from "./form.ts";
import type { InView } from "./types.ts";
/** A reset leaves it running: the server still refuses, whatever is in the form. */
export declare const Unlock: (until: Effect.Effect<void>) => Command.Factory<{}, {
    readonly _tag: "Asked";
    readonly step: Step<never, never>;
    readonly value: unknown;
}, false, never>;
/** What people do in a control names its field. The page can write there as well, and says so. */
export declare const isTyping: <V>(value: V) => boolean;
/** A program can still write in a control that is disabled. */
export declare const closing: (through?: Spec["through"]) => Spec["through"] & {};
/** Whether a refusal of the server locks the form: see `lockedUntil` of `Form.Rejected`. */
export declare const isLocked: <Name extends string, E, T>(view: InView<Name, E, T>) => boolean;
