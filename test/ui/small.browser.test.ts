import { Effect, Exit, Schema, Scope } from "effect"
import { UiSchema } from "effect/ui"
import { Html, HtmlHydrate, HtmlServer } from "effect/ui/html"
import { afterEach, expect, it } from "vitest"
import { page, userEvent } from "vitest/browser"
import { OmegaForm } from "../../src/index.ts"

const { part } = OmegaForm

const Contact = Schema.Struct({
  name: Schema.NonEmptyString,
  company: Schema.NullOr(Schema.String),
  message: Schema.String.check(Schema.isMinLength(5))
})
const ContactForm = OmegaForm.small({ inputs: { string: part.text, textarea: part.textarea } }).make("Contact", Contact)

const Message = UiSchema.TaggedEnum({ Sent: { text: Schema.String } })
const Page = Html.component({ name: "Page", model: Schema.String, message: Message }).make({
  init: () => "",
  update: (_, { text }) => text,
  view: (h, sent) =>
    ContactForm.Form(h, {
      props: { initial: { company: "Acme" } },
      onEmit: { Submitted: ({ value: { company, message, name } }) => Message.Sent({ text: `${name} ${company} ${message}` }) },
      view: ({ root, submit }) =>
        root(h.form).children(
          ContactForm.Input(h, "name"),
          ContactForm.Input(h, "company"),
          ContactForm.Input(h, "message", { kind: "textarea" }),
          submit(h.button).children("Send"),
          h.output(sent)
        )
    })
})

const scope = Scope.makeUnsafe()
const container = document.body.appendChild(document.createElement("div"))
afterEach(async () => {
  await Effect.runPromise(Scope.close(scope, Exit.void))
  container.remove()
})

const field = (name: string) => page.getByRole("textbox", { name })

it("goes on from the page of the server, with what people typed before the code ran", async () => {
  const { html, state } = await Effect.runPromise(HtmlServer.renderToHtml(Page, {}))
  container.innerHTML = html
  const drawn = field("Name").element()
  await userEvent.fill(field("Name"), "Ada")
  await userEvent.fill(field("Message"), "Hi")
  // SAFETY: it is the state, as a page carries it.
  const sent = JSON.parse(HtmlServer.serializeState(state)) as typeof state
  const { adopted } = await Effect.runPromise(
    Effect.provideService(HtmlHydrate.hydrateEffect(Page, {}, container, sent), Scope.Scope, scope)
  )
  await Effect.runPromise(adopted)
  expect(field("Name").element()).toBe(drawn)
  await expect.element(field("Name")).toHaveValue("Ada")

  await userEvent.click(page.getByRole("button", { name: "Send" }))
  await expect.element(page.getByText("Enter at least 5 characters")).toBeInTheDocument()
  // Without an error list the first field with an error gets the focus.
  await expect.element(field("Message")).toHaveFocus()
  await userEvent.fill(field("Message"), "Hello")
  await userEvent.click(page.getByRole("button", { name: "Send" }))
  await expect.element(page.getByText("Ada Acme Hello")).toBeInTheDocument()
})
