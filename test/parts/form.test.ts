import { assert, it, layer } from "@effect/vitest"
import { Effect, Layer, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html, HtmlServer } from "effect/ui/html"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { checked } from "../../src/parts/blur.ts"
import { make, root } from "../../src/parts/core.ts"
import { defaults } from "../../src/parts/defaults.ts"
import { field } from "../../src/parts/field.ts"
import { frame } from "../../src/parts/frame.ts"
import { ids } from "../../src/parts/ids.ts"
import { errors } from "../../src/parts/list.ts"
import { number } from "../../src/parts/number.ts"
import { reset } from "../../src/parts/reset.ts"
import { rows } from "../../src/parts/rows.ts"
import { isSaving, Rejected, saving, submit } from "../../src/parts/saving.ts"
import { translated } from "../../src/parts/translate.ts"
import { english } from "../../src/parts/words.ts"

const Order = Schema.Struct({
  name: Schema.String.check(Schema.isMinLength(2)),
  note: Schema.NullOr(Schema.String),
  count: Schema.Finite,
  level: Schema.String.pipe(Schema.withConstructorDefault(Effect.succeed("Medium"))),
  people: Schema.Array(Schema.Struct({ name: Schema.NonEmptyString }))
})

let saved: ReadonlyArray<typeof Order.Type> = []
let answer: Effect.Effect<number, Rejected> = Effect.succeed(7)

class SaveOrder extends Command.Service<SaveOrder>()("SaveOrder", {
  args: { order: Schema.toType(Order) },
  success: Schema.Number,
  error: Rejected
}) {
  static readonly layer = this.toLayer(({ order }) =>
    Effect.suspend(() => {
      saved = [...saved, order]
      return answer
    })
  )
}

const OrderForm = make("OrderForm", Order, saving((order) => SaveOrder.make({ order })), defaults)
const german = translated({ "validation.empty": "Bitte ausfüllen" })

const OrderPage = Html.component({
  name: "OrderPage",
  model: Schema.Null,
  message: UiSchema.TaggedEnum({ Sent: {} })
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    OrderForm.Form(h, {
      props: { initial: { name: "Ada", people: [{ name: "Ann" }, { name: "Bob" }] } },
      view: ({ form }) => {
        const [name, note, count] = [field(form, "name"), field(form, "note"), field(form, "count")] as const
        const people = rows(form, "people")
        return root(form)(h.form).children(
          frame(h, name, { label: "Name", hint: "As on the parcel", words: english }, (described) =>
            checked(form, "name", name.control)(h.input.attrs(described))),
          frame(h, note, { label: "Note", words: english }, (described) => note.control(h.textarea.attrs(described))),
          frame(h, count, { label: "Count", words: german }, (described) =>
            number(form, count)(h.input.attrs(described))),
          people.rows.map((row) =>
            h.div.key(row.key).children(
              field(form, `people.${row.index}.name`).control(h.input.attr("aria-label", `Person ${row.index + 1}`)),
              row.remove(h.button).children(`Remove ${row.index + 1}`)
            )
          ),
          people.add(h.button).children("Add"),
          h.output.attr("data-testid", "state").children(
            `${form.isDirty} ${form.submitted} ${isSaving(form)} ${form.values.level} ${form.values.note}`
          ),
          errors(h, form, { title: "Please check", labels: { name: "Name", count: "Count" }, words: english }),
          submit(form)(h.button).children("Send"),
          reset(form)(h.button).children("Reset")
        )
      }
    })
})

const box = (name: string) => HtmlLocator.role("textbox", { name })
const button = (name: string) => HtmlLocator.role("button", { name })
const state = Locator.testId("state")
const list = HtmlLocator.role("alert")

const open = Effect.suspend(() => {
  saved = []
  answer = Effect.succeed(7)
  return HtmlPlay.make(OrderPage, {})
})

layer(Layer.merge(TestHost.layer(), SaveOrder.layer))((it) => {
  it.effect("starts from the defaults, and an emptied field is empty as the schema says it", () =>
    Effect.gen(function*() {
      const play = yield* open
      yield* play.expect(state).toHaveText("false false false Medium null")
      yield* play.type(box("Note"), "x")
      yield* play.expect(state).toHaveText("true false false Medium x")
      yield* play.type(box("Note"), "")
      yield* play.expect(state).toHaveText("false false false Medium null")
    }))

  it.effect("shows an error when people leave the field, until it is right", () =>
    Effect.gen(function*() {
      const play = yield* open
      yield* play.type(box("Name"), "A")
      yield* play.expect(list).toHaveText("")
      yield* play.focus(box("Name"))
      yield* play.blur(box("Name"))
      yield* play.expect(list).toHaveText(/Name Enter at least 2 characters/)
      yield* play.expect(box("Name")).toHaveAttribute("aria-invalid", "true")
      yield* play.type(box("Name"), "Al")
      yield* play.expect(list).toHaveText("")
    }))

  it.effect("shows every error on submit, keeps what isn't a number, and saves once all is right", () =>
    Effect.gen(function*() {
      const play = yield* open
      yield* play.type(box("Name"), "A")
      yield* play.type(box("Count"), "1,")
      yield* play.click(button("Send"))
      yield* play.expect(list).toHaveText(/Name Enter at least 2 characters.*Count Enter a valid value/)
      yield* play.expect(box("Count")).toHaveValue("1,")
      assert.deepStrictEqual(saved, [])
      yield* play.type(box("Name"), "Bob")
      yield* play.type(box("Count"), "3")
      yield* play.click(button("Send"))
      yield* play.expect(state).toHaveText("false true false Medium null")
      assert.deepStrictEqual(saved, [
        { name: "Bob", note: null, count: 3, level: "Medium", people: [{ name: "Ann" }, { name: "Bob" }] }
      ])
    }))

  it.effect("says an empty number in the language of the field", () =>
    Effect.gen(function*() {
      const play = yield* open
      yield* play.click(button("Send"))
      yield* play.expect(Locator.text("Bitte ausfüllen")).toExist()
    }))

  it.effect("shows what the server refuses on its field, until the field changes", () =>
    Effect.gen(function*() {
      const play = yield* open
      answer = Effect.fail(new Rejected({ errors: [{ path: "name", message: "Taken" }] }))
      yield* play.type(box("Count"), "1")
      yield* play.click(button("Send"))
      yield* play.expect(list).toHaveText(/Name Taken/)
      yield* play.type(box("Name"), "Cy")
      yield* play.expect(list).toHaveText("")
    }))

  it.effect("goes back to what was saved last", () =>
    Effect.gen(function*() {
      const play = yield* open
      yield* play.type(box("Count"), "1")
      yield* play.type(box("Name"), "Cy")
      yield* play.click(button("Send"))
      yield* play.type(box("Name"), "Dan")
      yield* play.click(button("Reset"))
      yield* play.expect(box("Name")).toHaveValue("Cy")
    }))

  it.effect("removes and adds rows", () =>
    Effect.gen(function*() {
      const play = yield* open
      yield* play.click(button("Remove 1"))
      yield* play.expect(box("Person 1")).toHaveValue("Bob")
      yield* play.click(button("Add"))
      yield* play.type(box("Person 2"), "Cy")
      yield* play.expect(box("Person 2")).toHaveValue("Cy")
      yield* play.expect(box("Person 3")).toHaveCount(0)
    }))

  it.effect("gives a field the id of the page, in its label, its control and the link to it", () =>
    Effect.gen(function*() {
      const Named = make("Named", Schema.Struct({ name: Schema.NonEmptyString }), ids((path) => `contact-${path}`))
      const NamedPage = Html.component({ name: "NamedPage", model: Schema.Null, message: Schema.Never }).make({
        init: () => null,
        update: ($) => $.model,
        view: (h) =>
          Named.Form(h, {
            view: ({ form }) => {
              const name = field(form, "name")
              return root(form)(h.form).children(
                frame(h, name, { label: "Name", words: english }, (described) =>
                  name.control(h.input.attrs({ ...described, "aria-invalid": "true" }))),
                errors(h, form, { title: "Please check", labels: { name: "Name" }, words: english }),
                h.button.children("Send")
              )
            }
          })
      })
      const play = yield* HtmlPlay.make(NamedPage, {})
      // An error the page found itself stands, whatever the form finds.
      yield* play.expect(box("Name")).toHaveAttribute("aria-invalid", "true")
      yield* play.click(button("Send"))
      yield* play.expect(box("Name")).toHaveAttribute("id", "contact-name")
      yield* play.expect(HtmlLocator.role("link", { name: "Name" })).toHaveAttribute("href", "#contact-name")
    }))
})

it.effect("is drawn on the server, and posts until the code runs", () =>
  Effect.gen(function*() {
    const { failures, html } = yield* HtmlServer.renderToHtml(OrderPage, {})
    assert.deepStrictEqual(failures, [])
    assert.match(html, /<form[^>]*method="post"/)
    assert.match(html, /value="Ada"/)
  }).pipe(Effect.provide(SaveOrder.layer)))
