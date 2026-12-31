import { inspect } from "node:util"
import { assert, describe, it, layer } from "@effect/vitest"
import { Effect, Schema } from "effect"
import { Command } from "effect/ui"
import { Html, HtmlServer } from "effect/ui/html"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { branch } from "../../src/trial/branch.ts"
import * as Form from "../../src/trial/form.ts"
import * as Input from "../../src/trial/input.ts"
import * as Messages from "../../src/trial/messages.ts"
import { number } from "../../src/trial/number.ts"
import * as Save from "../../src/trial/save.ts"

const Contact = Schema.Struct({
  name: Schema.String.check(Schema.isMinLength(2)),
  age: Schema.Finite,
  by: Schema.Union([
    Schema.Struct({ _tag: Schema.Literal("Email"), note: Schema.String, email: Schema.NonEmptyString }),
    Schema.Struct({ _tag: Schema.Literal("Phone"), note: Schema.String, phone: Schema.NonEmptyString })
  ])
})

const answer = (name: string) =>
  name === "Taken"
    ? Effect.fail({ errors: [{ path: "name", message: "This name is taken" }] })
    : Effect.succeed(name)

const saveIt = ({ name }: typeof Contact.Type) => Command.make("SaveIt", {}, () => answer(name) as never).make()

const ContactForm = Save.withSave(
  Messages.withMessages(Form.make("ContactForm", Contact), Messages.english),
  saveIt as never
)

const initial = { name: "Ada", age: 36, by: { _tag: "Email", note: "hi", email: "a@b.c" } } as const

const pageWith = (name: string) =>
  Html.component({ name: "Page", model: Schema.String, message: Schema.String }).make({
    init: () => "",
    update: (_, saved) => saved,
    view: (h, saved) =>
      h.main(
        ContactForm(h, {
          props: { initial: { ...initial, name } },
          onEmit: { Submitted: ({ value }) => String(value) },
          view: (form) =>
            form.root(h.form).children(
              Input.text(form, "name"),
              number(form, "age"),
              branch(form, "by") as never,
              Save.submit(form as never)(h.button).children("Send"),
              h.output.attr("data-values", "now").children(JSON.stringify(form.values))
            )
        }),
        h.p.attr("data-saved", "yes").children(saved)
      )
  })

const box = (name: string) => HtmlLocator.role("textbox", { name })
const send = HtmlLocator.role("button", { name: "Send" })
const saved = Locator.attr("data-saved", "yes")
const errorOf = (text: string) => Locator.text(text)

layer(TestHost.layer(), { buildPerTest: true })("a small form with a few modules on top", (it) => {
  it.effect("says what is wrong on submit, and stops when it is right", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(pageWith(""), {})
      yield* play.expect(box("Name")).toHaveAttribute("aria-invalid", false)
      yield* play.click(send)
      yield* play.expect(box("Name")).toHaveAttribute("aria-invalid", "true")
      yield* play.expect(errorOf("Enter at least 2 characters")).toHaveCount(1)
      yield* play.type(box("Name"), "Bob")
      yield* play.expect(box("Name")).toHaveAttribute("aria-invalid", false)
      yield* play.expect(errorOf("Enter at least 2 characters")).toHaveCount(0)
    }))

  it.effect("saves, and shows what the server refuses until that field changes", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(pageWith("Taken"), {})
      yield* play.click(send)
      yield* play.expect(errorOf("This name is taken")).toHaveCount(1)
      yield* play.expect(saved).toHaveText("")
      yield* play.type(box("Name"), "Free")
      yield* play.expect(errorOf("This name is taken")).toHaveCount(0)
      yield* play.click(send)
      yield* play.expect(saved).toHaveText("Free")
    }))

  it.effect("keeps half a number and refuses it", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(pageWith("Ada"), {})
      yield* play.type(box("Age"), "-")
      yield* play.expect(box("Age")).toHaveValue("-")
      yield* play.click(send)
      yield* play.expect(errorOf("Enter a number")).toHaveCount(1)
      yield* play.expect(saved).toHaveText("")
    }))

  it.effect("starts another branch, and keeps what people wrote", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(pageWith("Ada"), {})
      yield* play.type(HtmlLocator.role("combobox", { name: "By" }), "Phone")
      yield* play.expect(Locator.attr("data-values", "now")).toHaveText(
        JSON.stringify({ name: "Ada", age: 36, by: { _tag: "Phone", note: "hi", email: "a@b.c", phone: "" } })
      )
    }))
})

const drawn = (schema: Schema.Codec<any, any>, start: object, path?: string) => {
  const Any = Form.make("AnyForm", schema)
  const One = Html.component({ name: "One", model: Schema.Null, message: Schema.Never }).make({
    init: () => null,
    update: ($) => $.model,
    view: (h) =>
      Any(h, {
        props: { initial: start },
        view: (form) => form.root(h.form).children(path === undefined ? null : Input.text(form as never, path as never) as never)
      })
  })
  return Effect.map(HtmlServer.renderToHtml(One, {}), ({ failures }) => failures.length === 0 ? "" : inspect(failures, { depth: 9 }))
}

describe("a part of the schema the page has no module for", () => {
  const Day = Schema.Struct({ day: Schema.DateFromString })

  it.effect("stops a text input on a date, which would take 31 February for 2 March", () =>
    Effect.gen(function*() {
      const said = yield* drawn(Day, { day: "2024-02-29" }, "day")
      assert.include(said, `"day" isn't plain text`)
    }))

  it.effect("stops a form with a secret, wherever it is", () =>
    Effect.gen(function*() {
      const Account = Schema.Struct({ account: Schema.Struct({ password: Schema.RedactedFromValue(Schema.String) }) })
      const said = yield* drawn(Account, {})
      assert.include(said, `"account.password" is a secret`)
    }))

  it.effect("leaves what nobody draws to the schema", () =>
    Effect.gen(function*() {
      assert.strictEqual(yield* drawn(Day, { day: "2024-02-29" }), "")
    }))
})
