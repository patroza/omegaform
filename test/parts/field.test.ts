import { assert, it } from "@effect/vitest"
import { Effect, Schema } from "effect"
import type { View } from "effect/ui"
import { Html, HtmlServer } from "effect/ui/html"
import * as Field from "../../src/parts/Field.ts"
import * as Form from "../../src/parts/Form.ts"
import * as Messages from "../../src/parts/Messages.ts"

const Contact = Form.make("Contact", Schema.Struct({ email: Schema.NonEmptyString, note: Schema.String })).pipe(
  Form.withMessages(Messages.english)
)
const Newsletter = Form.withMessages(
  Form.make("Newsletter", Schema.Struct({ email: Schema.NonEmptyString })),
  Messages.english
)

const drawn = (view: (h: Html.H<never>) => View.Content<never>) =>
  Effect.gen(function*() {
    const Page = Html.component({ name: "Page", model: Schema.Null, message: Schema.Never }).make({
      init: () => null,
      update: ($) => $.model,
      view
    })
    const { failures, html } = yield* HtmlServer.renderToHtml(Page, {})
    assert.deepStrictEqual(failures, [])
    return html
  })

const options: Field.Options = { label: "Email", description: "We answer there" }
const email = Field.text("email", options)

it.effect("draws the same text with the form first, last or bound", () =>
  Effect.gen(function*() {
    const [first, last, bound] = yield* Effect.all([
      drawn((h) =>
        Contact(h, { view: (form) => Form.root(form)(h.form).children(Field.text(form, "email", options)) })
      ),
      drawn((h) => Contact(h, { view: (form) => Form.root(form)(h.form).children(email(form)) })),
      drawn((h) =>
        Contact(h, {
          view: (form) => {
            const text = Field.text(form)
            return Form.root(form)(h.form).children(text("email", options))
          }
        })
      )
    ])
    assert.match(first, /<input[^>]*name="email"/)
    assert.match(first, /We answer there/)
    assert.strictEqual(last, first)
    assert.strictEqual(bound, first)
  }))

it.effect("draws one field in several forms", () =>
  Effect.gen(function*() {
    const html = yield* drawn((h) =>
      Newsletter(h, { view: (form) => Form.root(form)(h.form).children(email(form)) })
    )
    assert.match(html, /<input[^>]*name="email"/)
  }))

it.effect("finds the same field with the form first, last or bound", () =>
  Effect.gen(function*() {
    yield* drawn((h) =>
      Contact(h, {
        props: { initial: { email: "ada@example.com", note: "" } },
        view: (form) => {
          const values = [Field.make(form, "email"), Field.make("email")(form), Field.make(form)("email")]
          for (const { path, value } of values) assert.deepStrictEqual([path, value], ["email", "ada@example.com"])
          return Form.root(form)(h.form).children(h.input)
        }
      })
    )
  }))
