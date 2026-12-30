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
            const text = Field.textWith(form)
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

it.effect("finds the same field with the form first or last", () =>
  drawn((h) =>
    Contact(h, {
      props: { initial: { email: "ada@example.com", note: "" } },
      view: (form) => {
        const values = [Field.make(form, "email"), Field.make("email")(form)]
        for (const { path, value } of values) assert.deepStrictEqual([path, value], ["email", "ada@example.com"])
        return Form.root(form)(h.form).children(h.input)
      }
    })
  ))

it.effect("offers the choices of a field and marks the chosen one", () =>
  Effect.gen(function*() {
    const Topic = Form.make("Topic", Schema.Struct({ topic: Schema.Literals(["order", "other"]) }))
    const html = yield* drawn((h) =>
      Topic(h, {
        props: { initial: { topic: "other" } },
        view: (form) => {
          const topic = Field.make(form, "topic")
          const choices = Field.choices(topic, [
            { value: "order", label: "My order" },
            { value: "other", label: "Else" }
          ])
          return Form.root(form)(h.form).children(
            topic.control(h.select).children(
              ...choices.map(({ isChosen, key, label }) =>
                h.option.key(key).attrs({ value: key }).selected(isChosen).children(label)
              )
            )
          )
        }
      })
    )
    assert.match(html, /<option[^>]*value="order"[^>]*>My order/)
    assert.doesNotMatch(html, /<option[^>]*value="order"[^>]* selected/)
    assert.match(html, /<option[^>]* selected[^>]*>Else/)
  }))

it.effect("gives label, control and error the ids of the page", () =>
  Effect.gen(function*() {
    const idOf = (path: string) => `contact-${path}`
    const [last, first] = yield* Effect.all(
      [Contact.pipe(Form.withIds(idOf)), Form.withIds(Contact, idOf)].map((Own) =>
        drawn((h) => Own(h, { view: (form) => Form.root(form)(h.form).children(email(form)) }))
      )
    )
    assert.match(last ?? "", /<input[^>]*id="contact-email"/)
    assert.match(last ?? "", /<label[^>]*for="contact-email"/)
    assert.strictEqual(first, last)
  }))
