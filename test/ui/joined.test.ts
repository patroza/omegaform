// Parts that touch the same lines of `Form`: a merge can drop one of them without a conflict.
import { assert, it, layer } from "@effect/vitest"
import { Effect, Schema } from "effect"
import { Component, UiSchema } from "effect/ui"
import { Html, HtmlServer } from "effect/ui/html"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { OmegaForm } from "../../src/index.ts"

const LanguageSchema = Schema.Literals(["en", "it"])

const Language = Html.component({
  name: "Language",
  model: LanguageSchema,
  message: Schema.Never,
  shares: { value: ({ model }) => model, schema: LanguageSchema }
}).make({ init: () => "it", update: ($) => $.model })

const italian: OmegaForm.Messages = {
  "general.fields.name": "Nome",
  "form.includes_error": "Il modulo contiene errori",
  "name.errors.short": "Almeno due lettere"
}

const NameForm = OmegaForm.bare.extend({
  trans: { from: Language, texts: (language) => language === "it" ? italian : undefined }
}).make(
  "NameForm",
  Schema.Struct({
    name: Schema.String.check(Schema.isMinLength(2, { message: "Two letters or more", key: "name.errors.short" }))
  })
)

const pageProps = Schema.Struct({ from: Schema.optional(Schema.declare((_): _ is OmegaForm.Posted => true)) })

const Page = Html.component({ name: "Page", props: pageProps, model: Schema.Null, message: Schema.Never }).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    OmegaForm.Leaving(h, {
      view: ({ asking }) =>
        h.div(
          asking ? h.p("Asking") : null,
          NameForm.Form(h, {
            props: { from: h.props.from },
            view: ({ root, submit }) =>
              root(h.form).children(
                NameForm.Input(h, "name"),
                NameForm.Errors(h),
                submit(h.button).children("Salva")
              )
          })
        )
    })
})

const App = Component.provide(Page, [Language])

const starting = OmegaForm.renderer<string>((h, f) =>
  f.wrap(
    f.control(h.input.attr("data-start", String(f.start)))
      .value(f.value ?? "")
      .on("input", ({ value }) => f.change(value))
  )
)
const FollowForm = OmegaForm.bare.extend({ inputs: { starting } }).make("FollowForm", Schema.Struct({ name: Schema.NonEmptyString }), { followInitial: true })
const Message = UiSchema.TaggedEnum({ Loaded: {}, AskedToClose: {}, Closed: {} })

const DialogPage = Html.component({
  name: "DialogPage",
  model: Schema.Struct({ name: Schema.String, closing: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ name: "one", closing: false }),
  update: {
    Loaded: ($) => $.evolve({ name: "two" }),
    AskedToClose: ($) => $.evolve({ closing: true }),
    Closed: ($) => $.evolve({ closing: false })
  },
  view: (h, { closing, name }) =>
    OmegaForm.Leaving(h, {
      props: { closing },
      onEmit: { Closed: () => Message.Closed(), Stayed: () => Message.Closed() },
      view: ({ asking, discard, question }) =>
        h.div(
          h.button.on("click", Message.Loaded()).children("Load"),
          h.button.on("click", Message.AskedToClose()).children("Close"),
          asking ? question(h.div).children(discard(h.button).children("Discard")) : null,
          FollowForm.Form(h, {
            props: { initial: { name } },
            view: ({ root }) => root(h.form).children(FollowForm.Input(h, "name", { kind: "starting" }))
          })
        )
    })
})

layer(TestHost.layer(), { buildPerTest: true })("a form inside Leaving", (it) => {
  it.effect("still takes the language of the app, for the messages of its schema too", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, {})
      yield* play.type(HtmlLocator.role("textbox", { name: "Nome" }), "A")
      yield* play.click(HtmlLocator.role("button", { name: "Salva" }))
      yield* play.expect(Locator.attr("data-omega-form", "summary"))
        .toHaveText(/Il modulo contiene errori.*Nome.*Almeno due lettere/)
    }))

  it.effect("starts from the newest initial once people discard", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(DialogPage, {})
      const name = HtmlLocator.role("textbox", { name: "Name" })
      const press = (label: string) => play.click(HtmlLocator.role("button", { name: label }))
      yield* play.type(name, "mine")
      yield* press("Load")
      yield* press("Close")
      yield* play.expect(name).toHaveValue("mine")
      yield* play.expect(name).toHaveAttribute("data-start", "0")
      yield* press("Discard")
      yield* play.expect(name).toHaveValue("two")
      yield* play.expect(name).toHaveAttribute("data-start", "1")
    }))
})

it.live("draws a form posted without JavaScript in the language of the app", () =>
  Effect.gen(function*() {
    const posted = OmegaForm.read(NameForm, new URLSearchParams({ name: "A" }))
    assert.isFalse(posted.ok)
    const { html } = yield* HtmlServer.renderToHtml(App, { from: posted.state })
    assert.include(html, "Almeno due lettere")
    assert.include(html, "Il modulo contiene errori")
  }))
