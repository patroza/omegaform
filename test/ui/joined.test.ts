// Parts that touch the same lines of `Form`: a merge can drop one of them without a conflict.
import { assert, it, layer } from "@effect/vitest"
import { Effect, Schema } from "effect"
import { Component } from "effect/ui"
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

const NameForm = OmegaForm.extend({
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

layer(TestHost.layer(), { buildPerTest: true })("a form inside Leaving", (it) => {
  it.effect("still takes the language of the app, for the messages of its schema too", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, {})
      yield* play.type(HtmlLocator.role("textbox", { name: "Nome" }), "A")
      yield* play.click(HtmlLocator.role("button", { name: "Salva" }))
      yield* play.expect(Locator.attr("data-omega-form", "summary"))
        .toHaveText(/Il modulo contiene errori.*Nome.*Almeno due lettere/)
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
