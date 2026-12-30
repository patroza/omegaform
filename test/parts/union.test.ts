import { assert, layer } from "@effect/vitest"
import { Effect, Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { root } from "../../src/parts/internal/core.ts"
import { field } from "../../src/parts/internal/field.ts"
import { frame } from "../../src/parts/internal/frame.ts"
import { kept } from "../../src/parts/internal/kept.ts"
import { rows } from "../../src/parts/internal/rows.ts"
import { union } from "../../src/parts/internal/union.ts"
import { english } from "../../src/parts/internal/words.ts"
import { build } from "./build.ts"

const Request = Schema.Struct({
  name: Schema.NonEmptyString,
  city: Schema.String,
  extra: Schema.NullOr(Schema.Struct({ code: Schema.NonEmptyString })),
  contact: Schema.Union([
    Schema.TaggedStruct("Email", {
      address: Schema.String.check(Schema.isMinLength(3)),
      note: Schema.NullOr(Schema.String)
    }),
    Schema.TaggedStruct("Phone", {
      number: Schema.NonEmptyString,
      note: Schema.NullOr(Schema.String),
      times: Schema.Array(Schema.Struct({ at: Schema.NonEmptyString }))
    })
  ])
}).check(
  Schema.makeFilter(({ city, name }) => city !== "Rome" || { path: ["city"], issue: `${name} has no branch in Rome` })
)
const RequestForm = build("RequestForm", Request, { messages: english })

type Text =
  | "name"
  | "city"
  | "extra.code"
  | "contact.address"
  | "contact.number"
  | "contact.note"
  | `contact.times.${number}.at`

let drawn: ReadonlyArray<string> = []
let sent: ReadonlyArray<typeof Request.Type> = []

const Message = UiSchema.TaggedEnum({ Sent: { value: Schema.toType(Request) } })

const RequestPage = Html.component({ name: "RequestPage", model: Schema.Null, message: Message }).make({
  init: () => null,
  update: ($, { value }) => {
    sent = [...sent, value]
    return $.model
  },
  view: (h) =>
    RequestForm(h, {
      props: { initial: { extra: { code: "1" } } },
      onEmit: { Submitted: ({ value }) => Message.Sent({ value }) },
      view: (form) => {
        const contact = union(form, "contact", { Email: "By email", Phone: "By phone" })
        const text = (path: Text) =>
          kept(form, path, () => {
            drawn = [...drawn, path]
            const { control, issues } = field(form, path)
            return h.div.key(path).children(
              control(h.input.attr("aria-label", path)),
              h.p.attr("data-testid", `error ${path}`).children(issues.map(english).join())
            )
          })
        const times = rows(form, "contact.times")
        return root(form)(h.form).children(
          text("name"),
          text("city"),
          text("extra.code"),
          frame(h, form, contact.field, { label: "Contact" }, (described) =>
            contact.field.control(h.select.attr("aria-describedby", described)).children(
              h.option.attr("value", "").children("Choose"),
              contact.options.map(({ key, label }) => h.option.key(key).attr("value", key).children(label))
            )),
          contact.tag === "Email" ? text("contact.address") : null,
          contact.tag === "Phone" ? text("contact.number") : null,
          contact.tag === undefined ? null : text("contact.note"),
          times.rows.map(({ index }) => text(`contact.times.${index}.at`)),
          times.add(h.button).children("Add time"),
          h.button.children("Send")
        )
      }
    })
})

const box = (name: string) => HtmlLocator.role("textbox", { name })
const button = (name: string) => HtmlLocator.role("button", { name })
const contact = HtmlLocator.role("combobox", { name: "Contact" })
const error = (path: string) => Locator.testId(`error ${path}`)

const open = Effect.suspend(() => {
  sent = []
  drawn = []
  return HtmlPlay.make(RequestPage, {})
})

/** What was drawn since the last time. */
const taken = Effect.sync(() => {
  const paths = drawn
  drawn = []
  return paths
})

layer(TestHost.layer())((it) => {
  it.effect("sends the branch people chose, with what they wrote in a field both branches have", () =>
    Effect.gen(function*() {
      const play = yield* open
      yield* play.type(box("name"), "Ada")
      yield* play.change(contact, "Email")
      yield* play.type(box("contact.address"), "ada@example.com")
      yield* play.type(box("contact.note"), "After six")
      yield* play.change(contact, "Phone")
      yield* play.expect(box("contact.address")).toHaveCount(0)
      yield* play.expect(box("contact.note")).toHaveValue("After six")
      yield* play.type(box("contact.number"), "12")
      yield* play.click(button("Add time"))
      yield* play.type(box("contact.times.0.at"), "19:00")
      yield* play.click(button("Send"))
      assert.deepStrictEqual(sent, [{
        name: "Ada",
        city: "",
        extra: { code: "1" },
        contact: { _tag: "Phone", number: "12", note: "After six", times: [{ at: "19:00" }] }
      }])
    }))

  it.effect("shows an error on its field, also in a branch or an optional struct", () =>
    Effect.gen(function*() {
      const play = yield* open
      yield* play.type(box("extra.code"), "")
      yield* play.click(button("Send"))
      yield* play.expect(Locator.attr("data-omega-form", "error")).toHaveText("Enter a value")
      yield* play.expect(contact).toHaveAttribute("aria-invalid", "true")
      yield* play.expect(error("extra.code")).toHaveText("Enter a value")
      yield* play.change(contact, "Email")
      yield* play.type(box("contact.address"), "a")
      yield* play.click(button("Send"))
      yield* play.expect(error("contact.address")).toHaveText("Enter at least 3 characters")
      assert.deepStrictEqual(sent, [])
    }))

  it.effect("draws a kept field again only when its value or its error changes", () =>
    Effect.gen(function*() {
      const play = yield* open
      assert.deepStrictEqual(yield* taken, ["name", "city", "extra.code"])
      yield* play.type(box("name"), "A")
      yield* play.type(box("name"), "Ad")
      assert.deepStrictEqual(yield* taken, ["name", "name"])
      yield* play.type(box("city"), "Bern")
      assert.deepStrictEqual(yield* taken, ["city"])
      yield* play.type(box("name"), "")
      yield* play.expect(box("city")).toHaveValue("Bern")
      yield* taken
      yield* play.click(button("Send"))
      assert.deepStrictEqual(yield* taken, ["name"])
      yield* play.type(box("city"), "Oslo")
      assert.deepStrictEqual(yield* taken, ["city"])
      yield* play.type(box("name"), "Ada")
      yield* play.expect(error("name")).toHaveText("")
    }))

  it.effect("draws a kept field again when only the words of its error change", () =>
    Effect.gen(function*() {
      const play = yield* open
      yield* play.type(box("name"), "Ada")
      yield* play.type(box("city"), "Rome")
      yield* play.change(contact, "Email")
      yield* play.type(box("contact.address"), "ada@example.com")
      yield* play.click(button("Send"))
      yield* play.expect(error("city")).toHaveText("Ada has no branch in Rome")
      yield* play.type(box("name"), "Bob")
      yield* play.expect(error("city")).toHaveText("Bob has no branch in Rome")
    }))
})
