import { assert, it } from "@effect/vitest"
import { Cause, Effect, Exit, Redacted, Schema } from "effect"
import type { View } from "effect/ui"
import { Html, HtmlServer } from "effect/ui/html"
import { withDefaults } from "../../src/core/plain-defaults.ts"
import { type Any, root } from "../../src/parts/internal/core.ts"
import { travel } from "../../src/parts/internal/travel.ts"
import { build } from "./build.ts"

const secret = "hunter2hunter2"
const Password = Schema.RedactedFromValue(Schema.String)

const drawn = (view: (h: Html.H<never>) => View.Content<never>) =>
  HtmlServer.renderToHtml(
    Html.component({ name: "Page", model: Schema.Null, message: Schema.Never }).make({
      init: () => null,
      update: ($) => $.model,
      view
    }),
    {}
  )
const page = (h: Html.H<never>, form: Any) => root(form)(h.form).children(h.input)

const refusal = (view: (h: Html.H<never>) => View.Content<never>, path: string) =>
  Effect.gen(function*() {
    const exit = yield* Effect.exit(drawn(view))
    const said = Exit.match(exit, {
      onSuccess: ({ failures, html, state }) => {
        assert.notInclude(html + JSON.stringify(state), secret)
        return failures.map(({ cause }) => Cause.pretty(cause)).join()
      },
      onFailure: Cause.pretty
    })
    assert.include(said, `"${path}" is a secret`)
    assert.notInclude(said, secret)
  })

const SignIn = build("SignIn", Schema.Struct({ name: Schema.String, password: Password }))

it.effect("refuses a secret in `initial` by its field, without its value", () =>
  refusal(
    (h) =>
      SignIn(h, { props: { initial: { name: "Ada", password: secret } }, view: (form) => page(h, form) }),
    "password"
  ))

it.effect("draws a form with a secret nobody filled in", () =>
  Effect.gen(function*() {
    const { failures, html } = yield* drawn((h) =>
      SignIn(h, { props: { initial: { name: "Ada", password: "" } }, view: (form) => page(h, form) })
    )
    assert.deepStrictEqual(failures, [])
    assert.include(html, "<form")
  }))

const Deep = Schema.Struct({
  accounts: Schema.Array(Schema.Struct({ key: Schema.NullOr(Password) })),
  tokens: Schema.Record(Schema.String, Password),
  way: Schema.Union([Schema.Struct({ phone: Schema.String }), Schema.Struct({ pin: Password })])
})
const DeepForm = build("DeepForm", Deep, { codec: travel })
const empty = { accounts: [], tokens: {}, way: { phone: "1" } }

it.effect.each([
  { path: "accounts.1.key", initial: { ...empty, accounts: [{ key: null }, { key: secret }] } },
  { path: "tokens.shop", initial: { ...empty, tokens: { shop: secret } } },
  { path: "way.pin", initial: { ...empty, way: { pin: secret } } }
])("finds a secret at $path", ({ initial, path }) =>
  refusal((h) => DeepForm(h, { props: { initial }, view: (form) => page(h, form) }), path))

const Filled = build(
  "Filled",
  Schema.Struct({ password: Password.pipe(Schema.withConstructorDefault(Effect.succeed(Redacted.make(secret)))) }),
  { fills: withDefaults }
)

it.effect("refuses a secret that is a default of the schema", () =>
  refusal((h) => Filled(h, { view: (form) => page(h, form) }), "password"))
