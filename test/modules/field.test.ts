import { layer } from "@effect/vitest"
import { Effect, Match, Schema } from "effect"
import { Html } from "effect/ui/html"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { TestHost } from "effect/ui/testing"
import * as Field from "../../src/Field.ts"
import * as Form from "../../src/Form.ts"
import * as Input from "../../src/Input.ts"
import * as Messages from "../../src/Messages.ts"
import { make } from "./forms.ts"

const Pet = Schema.Union([
  Schema.TaggedStruct("Cat", { lives: Schema.NonEmptyString }),
  Schema.TaggedStruct("Dog", { breed: Schema.NonEmptyString })
])
const OwnerForm = make("OwnerForm", Schema.Struct({ name: Schema.NonEmptyString, nick: Schema.NonEmptyString, pet: Schema.NullOr(Pet) }))

const nameOf = Field.make("name")

const Page = Html.component({ name: "Page", model: Schema.Null, message: Schema.Unknown }).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    OwnerForm(h, {
      view: (form) => {
        const fields = [nameOf(form), Field.make(form)("nick", { validateOnBlur: true })]
        return form.root(h.form).children(
          fields.map(({ errorId, errors, id, input, label }) =>
            h.div.key(id).children(
              h.label.attr("for", id).children(label),
              input(h.input),
              h.p.attr("id", errorId).children(errors[0] ?? "")
            )
          ),
          Input.branch(form, "pet"),
          Match.value(Field.tag(form, "pet")).pipe(
            Match.tag("Cat", () => Input.text(form, "pet.lives")),
            Match.tag("Dog", () => Input.text(form, "pet.breed")),
            Match.when(null, () => h.p.attr("role", "note").children("No pet yet")),
            Match.exhaustive
          ),
          form.submit(h.button).children("Save")
        )
      }
    })
})

const SignupForm = Form.make("SignupForm", Schema.Struct({
  email: Schema.NonEmptyString,
  note: Schema.NonEmptyString,
  code: Schema.RedactedFromValue(Schema.NonEmptyString),
  agreed: Schema.String.check(Schema.makeFilter((value) => value === "yes" || "signup.agree"))
})).pipe(Form.withSecrets, Form.withMessages(Messages.make({ "validation.empty": "Bitte ausfüllen" })))

/** A checkbox that posts a text of its own. */
const agreed = Input.make<string>((h, field) =>
  field.control(h.input.attrs({ type: "checkbox", value: "yes" }))
    .checked(field.value === "yes")
    .on("change", ({ checked }) => field.change(checked ? "yes" : ""))
    .attr("aria-label", "Agree")
)

const Signup = Html.component({
  name: "Signup",
  model: Schema.Struct({ edits: Schema.Int }),
  message: Schema.Literal("Edited")
}).make({
  init: () => ({ edits: 0 }),
  update: ($) => $.evolve({ edits: $.model.edits + 1 }),
  view: (h, { edits }) =>
    SignupForm(h, {
      props: { initial: { agreed: "" } },
      view: (form) => {
        const [email, note, code] = [Field.make(form, "email"), Field.make(form, "note"), Field.make(form, "code")]
        return form.root(h.form.attr("action", "/signup")).children(
          email.input(h.input.on("input", () => "Edited" as const))
            .attrs({ id: "mine", type: "email", "aria-label": "Email" }),
          note.textarea(h.textarea.on("input", () => "Edited" as const)).attrs({ "aria-label": "Note", rows: "4" }),
          code.input(h.input).attrs({ type: "password", "aria-label": "Code" }),
          agreed(form, "agreed"),
          h.p.attr("role", "note").children(
            [...note.errors, ...code.errors, ...Field.make(form, "agreed").errors, `${edits} edits`].join(", ")
          ),
          form.submit(h.button).children("Save")
        )
      }
    })
})

const textbox = (name: string) => HtmlLocator.role("textbox", { name })

layer(TestHost.layer(), { buildPerTest: true })("Field", (it) => {
  it.effect("gives the parts of a text field", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Page, {})
      yield* play.click(HtmlLocator.role("button", { name: "Save" }))
      yield* play.expect(textbox("Name")).toHaveAttribute("aria-invalid", "true")
      yield* play.type(textbox("Name"), "Ada")
      yield* play.expect(textbox("Name")).toHaveValue("Ada")
      yield* play.expect(textbox("Nick")).toHaveAttribute("aria-invalid", "true")
    }))

  it.effect("says which branch a union is on", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Page, {})
      yield* play.expect(HtmlLocator.role("note")).toHaveCount(1)
      yield* play.click(HtmlLocator.role("radio", { name: "Dog" }))
      yield* play.expect(textbox("Breed")).toHaveCount(1)
      yield* play.expect(textbox("Lives")).toHaveCount(0)
    }))

  it.effect("wires a textarea, next to attributes and handlers of the page", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Signup, {})
      const [email, note, said] = [textbox("Email"), textbox("Note"), HtmlLocator.role("note")]
      yield* play.expect(email).toHaveAttribute("type", "email")
      yield* play.expect(email).toHaveAttribute("id", "mine")
      yield* play.expect(note).toHaveAttribute("name", "note")
      yield* play.expect(note).toHaveAttribute("rows", "4")
      yield* play.click(HtmlLocator.role("button", { name: "Save" }))
      yield* play.expect(note).toHaveAttribute("aria-invalid", "true")
      yield* play.expect(said).toHaveText("Bitte ausfüllen, Bitte ausfüllen, signup.agree, 0 edits")
      yield* play.type(note, "H")
      yield* play.expect(note).toHaveValue("H")
      yield* play.click(HtmlLocator.role("checkbox", { name: "Agree" }))
      yield* play.click(HtmlLocator.role("button", { name: "Save" }))
      yield* play.expect(said).toHaveText("Bitte ausfüllen, 1 edits")
    }))
})
