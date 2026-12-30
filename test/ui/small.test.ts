import { assert, describe, it, layer } from "@effect/vitest"
import { Deferred, Effect, Layer, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html, HtmlServer } from "effect/ui/html"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { OmegaForm } from "../../src/index.ts"

const { part } = OmegaForm

const smallForm = OmegaForm.small({
  inputs: {
    string: part.text,
    textarea: part.textarea,
    number: part.number,
    boolean: part.checkbox,
    radio: part.radio
  },
  errors: part.errors,
  status: part.status,
  fields: part.fields
})
// SAFETY: a form of `init` has everything a small one has. The same page is drawn with both, so they can't drift apart.
const fullForm: typeof smallForm = OmegaForm.init() as never

const Order = Schema.Struct({
  name: Schema.String.check(Schema.isMinLength(2)),
  note: Schema.NullOr(Schema.String),
  count: Schema.Finite.check(Schema.isGreaterThanOrEqualTo(1)),
  gift: Schema.Boolean,
  size: Schema.Literals(["S", "M"])
})
type Order = typeof Order.Type

const Emitted = UiSchema.TaggedEnum({ Sent: { value: Schema.Unknown } })
const Pressed = UiSchema.TaggedEnum({ Wrote: {} })

let calls: Array<Order> = []
let answer = Deferred.makeUnsafe<number, OmegaForm.Rejected>()
const settle = (respond: (pending: typeof answer) => Effect.Effect<boolean>) =>
  Effect.suspend(() => {
    const pending = answer
    answer = Deferred.makeUnsafe()
    return respond(pending)
  })
const accept = (id: number) => settle(Deferred.succeed(id))
const refuse = (path: string, message: string) =>
  settle(Deferred.fail(new OmegaForm.Rejected({ errors: [{ path, message }] })))

class SaveOrder extends Command.Service<SaveOrder>()("SaveOrder", {
  args: { order: Order },
  success: Schema.Number,
  error: OmegaForm.Rejected
}) {
  static readonly layer = Layer.fresh(this.toLayer(({ order }) =>
    Effect.suspend(() => {
      calls.push(order)
      return Deferred.await(answer)
    })
  ))
}

const pageOf = (form: typeof smallForm) => {
  const OrderForm = form.make("OrderForm", Order, { save: (order) => SaveOrder.make({ order }) })
  // Another component in the form, which writes a field that isn't its own.
  const Writer = Html.component({ name: "Writer", model: Schema.Null, message: Pressed }).make({
    init: () => null,
    update: ($) => $.send(OrderForm.Form, OrderForm.write("note", "from outside")),
    view: (h) => h.button.attr("type", "button").on("click", Pressed.Wrote()).children("Write")
  })
  return Html.component({ name: "Page", model: Schema.Null, message: Emitted, events: Emitted }).make({
    init: () => null,
    update: ($, message) => $.emit(message),
    view: (h) =>
      h.div(
        OrderForm.Form(h, {
          props: { initial: { name: "Ada", count: 2, size: "S" } },
          onEmit: { Submitted: ({ value }) => Emitted.Sent({ value }) },
          view: ({ field, isDirty, isValid, reset, root, saving, submit, submitted, values }) =>
            root(h.form).children(
              OrderForm.Input(h, "name", { hint: "As on the parcel", validateOnBlur: true }),
              OrderForm.Input(h, "note", { kind: "textarea" }),
              OrderForm.Input(h, "count", { max: 9 }),
              OrderForm.Input(h, "gift"),
              OrderForm.Input(h, "size"),
              h.output.attr("data-testid", "state").children(
                [isDirty, isValid, saving, submitted, values.name].map(String).join(" ")
              ),
              h.p.attr("data-testid", "name").children([field("name").value, ...field("name").errors].join(": ")),
              OrderForm.Errors(h),
              submit(h.button).children("Send"),
              reset(h.button).children("Reset"),
              OrderForm.Status(h),
              Writer(h, {})
            )
        })
      )
  })
}

const button = (name: string) => HtmlLocator.role("button", { name })
const [send, reset] = [button("Send"), button("Reset")]
const name = HtmlLocator.role("textbox", { name: /^Name/ })
const note = HtmlLocator.role("textbox", { name: /^Note/ })
const count = HtmlLocator.role("textbox", { name: /^Count/ })
const summary = HtmlLocator.role("alert")
const state = Locator.testId("state")

for (const [kind, form] of Object.entries({ small: smallForm, full: fullForm })) {
  it.live(`a form with the ${kind} setup is drawn on the server with its values`, () =>
    Effect.gen(function*() {
      const { html } = yield* HtmlServer.renderToHtml(pageOf(form), {})
      for (const drawn of ["method=\"post\"", "name=\"name\"", "value=\"Ada\"", "As on the parcel"]) {
        assert.include(html, drawn)
      }
    }).pipe(Effect.provide(SaveOrder.layer)))

  layer(Layer.mergeAll(TestHost.layer(), SaveOrder.layer), { buildPerTest: true })(`a form with the ${kind} setup`, (it) => {
    const open = Effect.suspend(() => {
      calls = []
      answer = Deferred.makeUnsafe()
      return HtmlPlay.make(pageOf(form), {})
    })

    it.effect("saves the decoded value once, and is clean afterwards", () =>
      Effect.gen(function*() {
        const play = yield* open
        yield* play.expect(state).toHaveText("false undefined false false Ada")
        yield* play.type(name, "Grace")
        yield* play.type(note, "Ring twice")
        yield* play.type(count, "3")
        yield* play.click(HtmlLocator.role("radio", { name: "M" }))
        yield* play.expect(state).toHaveText("true undefined false false Grace")
        yield* play.click(send)
        yield* play.click(send)
        assert.deepStrictEqual(calls, [{ name: "Grace", note: "Ring twice", count: 3, gift: false, size: "M" }])
        yield* play.expect(name).toBeDisabled()
        yield* play.expect(send).toHaveAttribute("aria-disabled", "true")
        yield* play.expect(Locator.text("Saving…")).toExist()
        yield* accept(7)
        yield* play.expect(state).toHaveText("false true false true Grace")
        assert.deepStrictEqual(play.root.emitted, [Emitted.Sent({ value: 7 })])
      }))

    it.effect("shows errors on submit, and takes each away once it is put right", () =>
      Effect.gen(function*() {
        const play = yield* open
        yield* play.type(name, "A")
        yield* play.type(count, "1,")
        yield* play.expect(name).toHaveAttribute("aria-invalid", false)
        yield* play.click(send)
        assert.deepStrictEqual(calls, [])
        yield* play.expect(name).toHaveAttribute("aria-invalid", "true")
        yield* play.expect(summary).toHaveText(/Enter at least 2 characters/)
        yield* play.expect(summary).toHaveText(/Enter a number/)
        yield* play.expect(count).toHaveValue("1,")
        yield* play.expect(Locator.testId("name")).toHaveText("A: Enter at least 2 characters")
        yield* play.type(name, "Al")
        yield* play.expect(Locator.testId("name")).toHaveText("Al")
        yield* play.expect(name).toHaveAttribute("aria-invalid", false)
        yield* play.expect(count).toHaveAttribute("aria-invalid", "true")
        yield* play.type(count, "0")
        yield* play.expect(summary).toHaveText(/Enter 1 or more/)
        yield* play.type(count, "4")
        yield* play.expect(state).toHaveText("true true false true Al")
      }))

    it.effect("shows a refusal on its field until that field changes", () =>
      Effect.gen(function*() {
        const play = yield* open
        yield* play.click(send)
        yield* refuse("name", "Taken")
        yield* play.expect(name).toHaveAttribute("aria-invalid", "true")
        yield* play.expect(summary).toHaveText(/Taken/)
        yield* play.type(note, "x")
        yield* play.expect(summary).toHaveText(/Taken/)
        yield* play.type(name, "Bob")
        yield* play.expect(name).toHaveAttribute("aria-invalid", false)
        yield* play.click(send)
        yield* accept(1)
        assert.deepStrictEqual(calls.map((order) => order.name), ["Ada", "Bob"])
      }))

    it.effect("goes back to the start, and drops the refusal of what was sent before", () =>
      Effect.gen(function*() {
        const play = yield* open
        yield* play.type(name, "Bob")
        yield* play.click(send)
        yield* play.click(reset)
        yield* play.expect(name).toHaveValue("Ada")
        yield* refuse("name", "Taken")
        yield* play.expect(name).toHaveAttribute("aria-invalid", false)
        yield* play.expect(state).toHaveText("false undefined false false Ada")
      }))

    it.effect("takes a value written from outside", () =>
      Effect.gen(function*() {
        const play = yield* open
        yield* play.click(button("Write"))
        yield* play.expect(note).toHaveValue("from outside")
        yield* play.expect(state).toHaveText("true undefined false false Ada")
      }))
  })
}

const Team = Schema.Struct({ people: Schema.Array(Schema.Struct({ name: Schema.NonEmptyString })) })
const teamForm = OmegaForm.small({ inputs: { string: part.text }, rows: part.rows, status: part.status })
const TeamForm = teamForm.make("TeamForm", Team)
const TeamPage = Html.component({ name: "Page", model: Schema.Null, message: Emitted, events: Emitted }).make({
  init: () => null,
  update: ($, message) => $.emit(message),
  view: (h) =>
    TeamForm.Form(h, {
      props: { initial: { people: [{ name: "Ada" }, { name: "Bob" }] } },
      onEmit: { Submitted: ({ value }) => Emitted.Sent({ value }) },
      view: ({ array, root, submit }) => {
        const people = array("people")
        return root(h.form).children(
          people.rows.map((person) =>
            person.root(h.fieldset).children(
              person.title(h.legend).children(`Person ${person.index + 1}`),
              TeamForm.Input(h, `${person.path}.name`),
              person.remove(h.button).children("Remove")
            )
          ),
          people.error(h.p),
          people.add(h.button).children("Add"),
          submit(h.button).children("Send"),
          TeamForm.Status(h)
        )
      }
    })
})

layer(TestHost.layer(), { buildPerTest: true })("a small form with rows", (it) => {
  it.effect("adds and removes them, and each keeps its value", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(TeamPage, {})
      const named = (path: string) => HtmlLocator.role("textbox").pipe(Locator.and(Locator.attr("name", path)))
      yield* play.click(button("Remove Person 1"))
      yield* play.expect(named("people.0.name")).toHaveValue("Bob")
      yield* play.expect(Locator.text("Row 1 removed, 1 left")).toExist()
      yield* play.click(button("Add"))
      yield* play.click(send)
      yield* play.expect(named("people.1.name")).toHaveAttribute("aria-invalid", "true")
      yield* play.type(named("people.1.name"), "Cy")
      yield* play.click(send)
      assert.deepStrictEqual(play.root.emitted, [Emitted.Sent({ value: { people: [{ name: "Bob" }, { name: "Cy" }] } })])
    }))
})

describe("a small form", () => {
  it("has `Errors` and `Status` only when it names them", () => {
    const plain = OmegaForm.small({ inputs: { string: part.text } }).make("Plain", Schema.Struct({ name: Schema.String }))
    assert.notProperty(plain, "Errors")
    assert.notProperty(plain, "Status")
  })

  it("throws in `make` when the schema needs a part it doesn't name", () => {
    const { make } = OmegaForm.small({ inputs: { string: part.text } })
    assert.throws(() => make("Order", Order), "OmegaForm Order: \"count\" needs a part this form doesn't name: `number: OmegaForm.part.number`")
    assert.throws(
      () => make("Contact", Schema.Struct({ mail: Schema.String.annotate({ format: "email" }) })),
      "OmegaForm Contact: \"mail\" needs a part this form doesn't name: `email: OmegaForm.part.email`"
    )
  })
})
