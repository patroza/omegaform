import { Component } from "effect/ui";
/** What a form tells the `Leaving` above it. */
export interface Unsaved {
    readonly form: string;
    readonly dirty: boolean;
    readonly saving: boolean;
    /** The last save was refused: whoever waited for it has to hear it, even if the form is clean. */
    readonly refused: boolean;
}
/** What a `Leaving` in another, such as a dialog over a page, tells it: people discard, and leave them both. */
export interface LeavingInside {
    readonly _tag: "DiscardedInside";
}
/**
 * Apart from `Leaving`, so that a form without it doesn't bundle it. It shares how many times people chose to discard:
 * when that changes, the forms reset.
 */
export declare const LeavingKey: Component.SharedKey<"OmegaFormLeaving", number, LeavingInside, Unsaved, Component.Shared<"OmegaFormLeaving">>;
