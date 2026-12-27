import { Schema } from "effect"
import { UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"
import { LeavingKey } from "./unsaved.ts"

const Events = UiSchema.TaggedEnum({ Discarded: {} })
const Message = UiSchema.TaggedEnum({ DiscardedChanges: {} })

/**
 * Tells the `Leaving` above about changes in something that isn't an OmegaForm, such as an editor. It draws nothing.
 *
 * On `Discarded`, reset what people wrote. A link goes on right after it.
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
    /** A save is running: whoever leaves waits for it, without a question. */
    saving: Schema.optional(Schema.Boolean),
    /** The last save failed: whoever waited for it is asked, also when `dirty` is `false`. */
    refused: Schema.optional(Schema.Boolean)
  }),
  model: Schema.Null,
  message: Message,
  events: Events,
  reads: {
    leaving: {
      provider: LeavingKey,
      optional: true,
      report: (_, { dirty, refused = false, saving = false }, id) => ({ form: id("form"), dirty, saving, refused }),
      onChange: () => Message.DiscardedChanges()
    }
  }
}).make({
  init: () => null,
  update: ($) => $.props.dirty && $.props.saving !== true ? $.emit(Events.Discarded()) : $.model,
  view: () => View.text("")
})
