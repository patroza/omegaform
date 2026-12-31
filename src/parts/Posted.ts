/**
 * A small form that the server checks. It takes the same view as a `Form`, but knows only the type of the schema: the
 * browser loads no schema of the form, no texts and no code that validates.
 *
 * **Example** (A contact form)
 *
 * ```ts
 * import * as Posted from "@omega-effect/form/Posted"
 * import type { Contact } from "./contact-schema.ts"
 *
 * const ContactForm = Posted.make<typeof Contact>("ContactForm")
 * ```
 */
import { Predicate, Schema } from "effect"
import type { View as UiView } from "effect/ui"
import { Html } from "effect/ui/html"
import { set } from "../core/path.ts"
import { Message } from "../form/form.ts"
import type { View } from "./Form.ts"
import type { Answer } from "./internal/answer.ts"

export type { Answer } from "./internal/answer.ts"

/** A form that posts to the server. */
export interface Posted<T, E> {
  <M, R = never>(h: Html.H<M>, options: {
    readonly key?: string
    readonly props?: { readonly answer?: Answer | undefined }
    readonly view: (form: View<T, E, "Form.withMessages" | "Form.withSave">) => UiView.Content<M, R>
  }): UiView.Content<M, R>
}

const Refused = Schema.Struct({ path: Schema.String, message: Schema.String })
const Props = Schema.Struct({
  answer: Schema.optional(Schema.Struct({ values: Schema.optional(Schema.Unknown), errors: Schema.Array(Refused) }))
})

/**
 * Creates a form from a name and the type of a schema.
 *
 * @category constructors
 */
export const make = <S extends { readonly Type: unknown; readonly Encoded: unknown }>(
  name: string,
  options: {
    /** The id of the control of each field, for a page whose links, styles or scripts know the ids. */
    readonly idOf?: (path: string) => string
  } = {}
): Posted<S["Type"], S["Encoded"]> =>
  // SAFETY: the types of the form come from its schema.
  Html.component({ name, props: Props, model: Schema.Unknown, message: Message, restore: false }).make({
    init: ({ props }) => props.answer?.values ?? {},
    // What people typed stays when the page around the form draws it again.
    update: ($, message) =>
      Predicate.isTagged(message, "ChangedField") ? set($.model, message.path, message.value) : $.model,
    parts: (p, values) => {
      const errors = p.props.answer?.errors ?? []
      const first = errors.find(({ path }) => path !== "")?.path ?? null
      const root = p.part("form", (b) => b.attrs({ novalidate: "", "data-omega-posted": "" }))
      const part = (tag: never, wire: (b: never) => Html.VoidElement<Message>) =>
        // The only `<form>` a form draws is its root.
        tag === "form"
          ? root
          : p.part(tag, (b: never) => {
              const control = wire(b)
              // Without a script the browser itself moves the focus to the first error.
              return control.elementAttrs["name"] === first ? control.attr("autofocus", "") : control
            })
      return {
        state: {
          session: { shown: [], state: { draft: values, baseline: values, submitted: errors.length > 0, edited: [] } },
          starts: 0,
          more: {}
        },
        own: { ...p, part },
        issues: errors,
        messages: (issue: { readonly message: string }) => issue.message,
        idOf: options.idOf ?? ((path: string) => p.id("field", path)),
        values,
        isDirty: false,
        isSubmitted: errors.length > 0
      }
    }
  }) as never
