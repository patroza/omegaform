// A form that names two text inputs and nothing else: `verify-package.sh` looks for the other parts in its bundle.
import { OmegaForm } from "@omega-effect/form"
import { Schema } from "effect"
import { Command } from "effect/ui"
import { Html } from "effect/ui/html"

const Contact = Schema.Struct({ name: Schema.NonEmptyString, message: Schema.NonEmptyString })

export class SendContact extends Command.Service<SendContact>()("SendContact", {
  success: Schema.Void,
  error: OmegaForm.Rejected
}) {}

// Written out: `const { part } = OmegaForm` would bring every part.
export const form = OmegaForm.small({
  inputs: { string: OmegaForm.part.text, textarea: OmegaForm.part.textarea }
})
export const ContactForm = form.make("ContactForm", Contact, { save: () => SendContact.make() })

export const Page = Html.component({ name: "Page", model: Schema.Null, message: Schema.Never }).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    ContactForm.Form(h, {
      view: ({ root, submit }) =>
        root(h.form).children(
          ContactForm.Input(h, "name"),
          ContactForm.Input(h, "message", { kind: "textarea" }),
          submit(h.button).children("Send")
        )
    })
})
