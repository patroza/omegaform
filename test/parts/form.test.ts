import { assert, it, layer } from "@effect/vitest"
import { Effect, Layer, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html, HtmlServer } from "effect/ui/html"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { withDefaults } from "../../src/core/plain-defaults.ts"
import { Rejected } from "../../src/form/rejected.ts"
import { checked } from "../../src/parts/internal/blur.ts"
import { root } from "../../src/parts/internal/core.ts"
import { field } from "../../src/parts/internal/field.ts"
import { frame } from "../../src/parts/internal/frame.ts"
import { errors } from "../../src/parts/internal/list.ts"
import { number } from "../../src/parts/internal/number.ts"
import { reset } from "../../src/parts/internal/reset.ts"
import { rows } from "../../src/parts/internal/rows.ts"
import { isSaving, refusals, saving, submit } from "../../src/parts/internal/saving.ts"
import { translated } from "../../src/parts/internal/translate.ts"
import { english } from "../../src/parts/internal/words.ts"
import { build } from "./build.ts"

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

const OrderForm = build("OrderForm", Order, {
  plugin: saving((order: typeof Order.Type) => SaveOrder.make({ order })),
  issues: refusals,
  fills: withDefaults,
  messages: english
})
const german = translated({ "validation.empty": "Bitte ausfüllen" })

const OrderPage = Html.component({
  name: "OrderPage",
  model: Schema.Null,
  message: UiSchema.TaggedEnum({ Sent: {} })
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    OrderForm(h, {
      props: { initial: { name: "Ada", people: [{ name: "Ann" }, { name: "Bob" }] } },
      view: (form) => {
        const [name, note, count] = [field(form, "name"), field(form, "note"), field(form, "count")] as const
        const people = rows(form, "people")
        return root(form)(h.form).children(
          frame(h, form, name, { label: "Name", description: "As on the parcel" }, (described) =>
            checked(form, "name", name.control)(h.input.attr("aria-describedby", described))),
          frame(h, form, note, { label: "Note" }, (described) =>
            note.control(h.textarea.attr("aria-describedby", described))),
          frame(h, { messages: german }, count, { label: "Count" }, (described) =>
            number(form, count)(h.input.attr("aria-describedby", described))),
          people.rows.map((row) =>
            h.div.key(row.key).children(
              field(form, `people.${row.index}.name`).control(h.input.attr("aria-label", `Person ${row.index + 1}`)),
              row.remove(h.button).children(`Remove ${row.index + 1}`)
            )
          ),
          people.add(h.button).children("Add"),
          h.output.attr("data-testid", "state").children(
            `${form.isDirty} ${form.isSubmitted} ${isSaving(form)} ${form.values.level} ${form.values.note}`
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
      const Named = build("Named", Schema.Struct({ name: Schema.NonEmptyString }), {
        idOf: (path) => `contact-${path}`,
        messages: english
      })
      const NamedPage = Html.component({ name: "NamedPage", model: Schema.Null, message: Schema.Never }).make({
        init: () => null,
        update: ($) => $.model,
        view: (h) =>
          Named(h, {
            view: (form) => {
              const name = field(form, "name")
              return root(form)(h.form).children(
                frame(h, form, name, { label: "Name" }, (described) =>
                  name.control(h.input.attr("aria-describedby", described).attr("aria-invalid", "true"))),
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
