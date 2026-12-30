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
import { Schema } from "effect"
import type { View as UiView } from "effect/ui"
import { Html } from "effect/ui/html"
import { set } from "../core/path.ts"
import { Message } from "../form/form.ts"
import type { View } from "./Form.ts"
import type { Answer } from "./internal/answer.ts"
import type { Any } from "./internal/core.ts"

export type { Answer } from "./internal/answer.ts"

/** A form that posts to the server. */
export interface Posted<T, E> {
  <M>(h: Html.H<M>, options: {
    readonly key?: string
    readonly props?: { readonly answer?: Answer | undefined }
    readonly view: (form: View<T, E, "Form.withMessages" | "Form.withSave">) => UiView.Content<M>
  }): UiView.Content<M>
}

/**
 * Creates a form from a name and the type of a schema.
 *
 * @category constructors
 */
export const make = <S extends { readonly Type: unknown; readonly Encoded: unknown }>(
  name: string
): Posted<S["Type"], S["Encoded"]> =>
  // SAFETY: the types of the form come from its schema.
  Html.component({
    name,
    // SAFETY: the page hands over what `Server.read` gave.
    props: Schema.Struct({ answer: Schema.optional(Schema.Unknown as Schema.Codec<Answer, unknown>) }),
    model: Schema.Unknown,
    message: Message,
    restore: false
  }).make({
    init: ({ props }) => props.answer?.values ?? {},
    // What people typed stays when the page around the form draws it again.
    update: ($, message) => message._tag === "ChangedField" ? set($.model, message.path, message.value) : $.model,
    parts: (p, values) => {
      const errors = p.props.answer?.errors ?? []
      const root = p.part("form", (b) => b.attrs({ novalidate: "", "data-omega-posted": "" }))
      const first = errors.find(({ path }) => path !== "")?.path ?? null
      /** Without a script the browser itself moves the focus to the first error. */
      const focused = <B extends Html.VoidElement<Message>>(wire: (b: B) => Html.VoidElement<Message>) =>
        (b: B) => {
          const control = wire(b)
          return control.elementAttrs["name"] === first ? control.attr("autofocus", "") : control
        }
      const form: Partial<Any> = {
        // SAFETY: a form that the browser doesn't save has no state besides its values.
        state: { more: {} } as never,
        // SAFETY: the only `<form>` a form draws is its root.
        own: { ...p, part: (tag: never, wire: never) => tag === "form" ? root : p.part(tag, focused(wire) as never) } as never,
        issues: errors,
        messages: (issue) => "message" in issue ? issue.message : "",
        idOf: (path) => p.id("field", path),
        values
      }
      return { ...form, isDirty: false, isSubmitted: errors.length > 0 }
    }
  }) as never
