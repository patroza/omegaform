import { Schema } from "effect"
import { Component, UiSchema } from "effect/ui"

/** What a form tells the `Leaving` above it. */
export const Unsaved = Schema.Struct({
  dirty: Schema.Boolean,
  saving: Schema.Boolean,
  /** The form's id, if its last save was refused: whoever waited for it has to hear it, even if the form is clean. */
  refused: Schema.UndefinedOr(Schema.String)
})

/** What a `Leaving` in another, such as a dialog over a page, tells it: people discard, and leave them both. */
export const LeavingInside = UiSchema.TaggedEnum({ DiscardedInside: {} })

/**
 * Apart from `Leaving`, so that a form without it doesn't bundle it. It shares how many times people chose to discard:
 * when that changes, the forms reset.
 */
export const LeavingKey = Component.sharedKey({
  name: "OmegaFormLeaving",
  schema: Schema.Finite,
  message: LeavingInside,
  receives: ["DiscardedInside"],
  reports: Unsaved
})
