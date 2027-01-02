import { Schema } from "effect";
import { Component } from "effect/ui";
/**
 * Apart from `Leaving`, so that a form without it doesn't bundle it. It shares how many times people chose to discard:
 * when that changes, the forms reset.
 */
export const LeavingKey = /* @__PURE__ */ (() => Component.sharedKey({
    name: "OmegaFormLeaving",
    schema: Schema.Finite,
    message: Schema.declare((_) => true),
    receives: ["DiscardedInside"],
    reports: Schema.declare((_) => true)
}))();
