import { Schema } from "effect"
import { UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"
import { LeavingKey } from "./unsaved.ts"

const Events = UiSchema.TaggedEnum({ Discarded: {} })
const Message = UiSchema.TaggedEnum({ DiscardedChanges: {} })

/**
 * Tells the `Leaving` above about changes in something that isn't an OmegaForm, such as an editor or a form not moved
 * yet. It draws nothing. An OmegaForm doesn't need it.
 *
 * On `Discarded`, reset what people wrote and set `dirty` to `false`: only then they go on. If that takes work, such as
 * deleting a draft, set `saving` to `true` until it is done, and `refused` to `true` if it fails: the question comes
 * back.
 *
 * @example
 * ```ts
 * OmegaForm.Unsaved(h, {
 *   props: { dirty: text !== saved },
 *   onEmit: { Discarded: () => Message.DiscardedText() }
 * })
 * ```
 */
export const Unsaved = Html.component({
  name: "OmegaFormUnsaved",
  props: Schema.Struct({
    /** Something isn't saved. */
    dirty: Schema.Boolean,
    /** Work is running: whoever leaves waits for it, without a question. */
    saving: Schema.optional(Schema.Boolean),
    /** That work failed: whoever waited for it is asked, also when `dirty` is `false`. */
    refused: Schema.optional(Schema.Boolean)
  }),
  model: Schema.Null,
  message: Message,
  events: Events,
  reads: {
    leaving: {
      provider: LeavingKey,
      optional: true,
      report: (_model, { dirty, refused, saving = false }, id) => ({
        dirty,
        saving,
        refused: refused === true ? id("leaving") : undefined
      }),
      onChange: () => Message.DiscardedChanges()
    }
  }
}).make({
  init: () => null,
  update: ($) => {
    const { dirty, refused, saving } = $.props
    return saving !== true && (dirty || refused === true) ? $.emit(Events.Discarded()) : $.model
  },
  view: () => View.text("")
})
