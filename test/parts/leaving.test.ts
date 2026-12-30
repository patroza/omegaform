import { assert, it } from "@effect/vitest"
import { Cause, Effect, Exit, Layer, Schema } from "effect"
import { UiSchema, type View } from "effect/ui"
import { Html, HtmlServer } from "effect/ui/html"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { root } from "../../src/parts/internal/core.ts"
import { field } from "../../src/parts/internal/field.ts"
import { Leaving, leaving } from "../../src/parts/internal/leaving.ts"
import { build } from "./build.ts"

const Profile = Schema.Struct({ name: Schema.String })
const Bare = build("Bare", Profile)
const Asks = build("Asks", Profile, { reads: leaving })

const Message = UiSchema.TaggedEnum({ AskedToClose: {}, Closed: {}, Stayed: {} })

const dialogWith = (form: (h: Html.H<typeof Message.Type>) => View.Content<typeof Message.Type>) =>
  Html.component({
    name: "Dialog",
    model: Schema.Literals(["open", "closing", "closed"]),
    message: Message
  }).make({
    init: () => "open",
    update: { AskedToClose: () => "closing", Closed: () => "closed", Stayed: () => "open" },
    view: (h, dialog) =>
      dialog === "closed"
        ? h.p.children("Closed")
        : h.div(
            h.button.on("click", Message.AskedToClose()).children("Close"),
            Leaving(h, {
              props: { closing: dialog === "closing" },
              onEmit: { Closed: () => Message.Closed(), Stayed: () => Message.Stayed() },
              view: ({ asking, discard }) =>
                h.div(form(h), asking ? discard(h.button).children("Discard") : null)
            })
          )
  })

it.effect("stops a form without the plug-in under a leave warning, and names the plug-in", () =>
  Effect.gen(function*() {
    const Page = dialogWith((h) => Bare(h, { view: (form) => root(form)(h.form).children(h.input) }))
    const exit = yield* Effect.exit(HtmlServer.renderToHtml(Page, {}))
    const said = Exit.match(exit, {
      onSuccess: ({ failures }) => failures.map(({ cause }) => Cause.pretty(cause)).join(),
      onFailure: Cause.pretty
    })
    assert.include(said, "OmegaForm Bare: what is around the form needs the plug-in \"leaving\"")
  }))

it.effect("draws a form without the plug-in where nothing asks for it", () =>
  Effect.gen(function*() {
    const Page = Html.component({ name: "Page", model: Schema.Null, message: Schema.Never }).make({
      init: () => null,
      update: ($) => $.model,
      view: (h) => Bare(h, { view: (form) => root(form)(h.form).children(h.input) })
    })
    const { failures } = yield* HtmlServer.renderToHtml(Page, {})
    assert.deepStrictEqual(failures, [])
  }))

it.effect("asks before a dialog with unsaved changes closes", () =>
  Effect.gen(function*() {
    const Page = dialogWith((h) =>
      Asks(h, {
        view: (form) => root(form)(h.form).children(field(form, "name").control(h.input.attr("aria-label", "Name")))
      })
    )
    const play = yield* HtmlPlay.make(Page, {})
    yield* play.type(HtmlLocator.role("textbox", { name: "Name" }), "Ada")
    yield* play.click(HtmlLocator.role("button", { name: "Close" }))
    yield* play.expect(Locator.text("Closed")).toHaveCount(0)
    yield* play.click(HtmlLocator.role("button", { name: "Discard" }))
    yield* play.expect(Locator.text("Closed")).toExist()
  }).pipe(Effect.scoped, Effect.provide(Layer.fresh(TestHost.layer()))))
