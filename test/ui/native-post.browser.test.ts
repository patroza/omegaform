import { Effect, Exit, Schema, Scope } from "effect"
import { BrowserHost, Html } from "effect/ui/html"
import { afterEach, expect, it } from "vitest"
import { page, userEvent } from "vitest/browser"
import * as Field from "../../src/Field.ts"
import * as Form from "../../src/Form.ts"
import * as Messages from "../../src/Messages.ts"

const AskForm = Form.make("AskForm", Schema.Struct({
  email: Schema.NonEmptyString,
  note: Schema.NonEmptyString,
  code: Schema.RedactedFromValue(Schema.NonEmptyString)
})).pipe(
  Form.withSecrets,
  Form.withNativePost,
  Form.withMessages(Messages.make({ "validation.empty": "Bitte ausfüllen" }))
)

const Page = Html.component({ name: "Page", model: Schema.Null, message: Schema.Never }).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    AskForm(h, {
      view: (form) => {
        const [email, note, code] = [Field.make(form, "email"), Field.make(form, "note"), Field.make(form, "code")]
        return form.root(h.form.attrs({ action: "/ask", target: "answer" })).children(
          h.input.attrs({ type: "hidden", name: "token", value: "t1" }),
          email.input(h.input).attrs({ type: "email", "aria-label": "Email" }),
          note.textarea(h.textarea).attrs({ "aria-label": "Note" }),
          code.input(h.input).attrs({ type: "password", "aria-label": "Code" }),
          h.output.children(note.errors),
          form.submit(h.button).children("Send"),
          h.iframe.attrs({ name: "answer", title: "Answer" })
        )
      }
    })
})

let close = () => Promise.resolve()
afterEach(() => close())

/** What the browser posts: into a frame, so this page stays. */
const open = async () => {
  const container = document.body.appendChild(document.createElement("div"))
  const scope = Scope.makeUnsafe()
  const posts: Array<Record<string, unknown>> = []
  const hear = (event: Event) => {
    // SAFETY: only a form submits.
    const form = event.target as HTMLFormElement
    const sent = { method: form.method, ...Object.fromEntries(new FormData(form)) }
    // The form cancels the ones it only checks.
    setTimeout(() => event.defaultPrevented || posts.push(sent))
  }
  window.addEventListener("submit", hear, true)
  close = async () => {
    window.removeEventListener("submit", hear, true)
    await Effect.runPromise(Scope.close(scope, Exit.void))
    container.remove()
  }
  await Effect.runPromise(BrowserHost.mountEffect(Page, {}, container).pipe(Scope.provide(scope)))
  return posts
}

it("lets the browser post a form that is right, once", async () => {
  const posts = await open()
  const send = page.getByRole("button", { name: "Send" })
  await userEvent.click(send)
  await expect.element(page.getByRole("status")).toHaveTextContent("Bitte ausfüllen")
  expect(posts).toEqual([])
  await userEvent.fill(page.getByLabelText("Email"), "a@b.c")
  await userEvent.fill(page.getByLabelText("Note"), "Hallo")
  await userEvent.fill(page.getByLabelText("Code"), "1234")
  await userEvent.click(send)
  await expect.poll(() => posts).toEqual([{ method: "post", token: "t1", email: "a@b.c", note: "Hallo", code: "1234" }])
  await userEvent.type(page.getByLabelText("Email"), "{Enter}")
  await expect.poll(() => posts.length).toBe(2)
  // Time for a post too many.
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(posts.length).toBe(2)
})
