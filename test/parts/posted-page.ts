/** The page of a contact form that the server checks. It knows the schema by its type alone. */
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import * as Field from "../../src/parts/Field.ts"
import * as Form from "../../src/parts/Form.ts"
import * as Posted from "../../src/parts/Posted.ts"
import type { Contact } from "./posted-schema.ts"

type View = Form.View<typeof Contact.Type, typeof Contact.Encoded, "Form.withMessages" | "Form.withSave">

/** What the form looks like, wherever it is checked. */
export const fields = (form: View) => {
  const text = Field.textWith(form)
  return [
    text("name", { label: "Name" }),
    text("email", { label: "Email", description: "We answer to this address" }),
    text("message", { label: "Message", control: Html.tags.textarea }),
    text("pin", { label: "PIN", control: Html.tags.input.attr("type", "password") }),
    Form.submit(form)(Html.tags.button).children("Send")
  ]
}

const ContactForm = Posted.make<typeof Contact>("ContactForm")

export const ContactPage = Html.component({
  name: "ContactPage",
  props: Schema.Struct({ answer: Schema.optional(Schema.Unknown as Schema.Codec<Posted.Answer, unknown>) }),
  model: Schema.Finite,
  message: UiSchema.TaggedEnum({ Counted: {} })
}).make({
  init: () => 0,
  update: ($) => $.model + 1,
  view: (h, count) =>
    h.main.children(
      h.button.attr("type", "button").on("click", { _tag: "Counted" }).children(`Drawn ${count}`),
      ContactForm(h, {
        props: { answer: h.props.answer },
        view: (form) =>
          Form.root(form)(h.form.attrs({ action: "/contact", "data-failed": "Not sent. Try again." })).children(
            ...fields(form)
          )
      })
    )
})
