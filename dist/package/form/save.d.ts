import { Command, Component } from "effect/ui";
import { type Spec, type Step } from "./form.ts";
import type { Saved, SaveWith, ValueOf } from "./types.ts";
export declare const FocusSubmit: Command.Factory<{}, Component.Noop | {
    readonly _tag: "Asked";
    readonly step: Step<never, never>;
    readonly value: unknown;
}, false, never>;
export declare const answered: Step<unknown>;
/** Saves the values once they are right. `Submitted` then has what the command answered. */
export declare const withSave: {
    <F extends {
        readonly form: Spec;
    }, A, R = never>(save: SaveWith<ValueOf<F>, A, R>): (form: F) => Saved<F, A, R>;
    <F extends {
        readonly form: Spec;
    }, A, R = never>(form: F, save: SaveWith<ValueOf<F>, A, R>): Saved<F, A, R>;
};
