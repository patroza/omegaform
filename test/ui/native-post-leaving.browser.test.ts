import { Effect, Exit, Schema, Scope } from "effect"
import { BrowserHost, Html } from "effect/ui/html"
import { afterEach, expect, it } from "vitest"
import { page, userEvent } from "vitest/browser"
import * as Form from "../../src/Form.ts"
import * as Input from "../../src/Input.ts"
import * as Leaving from "../../src/Leaving.ts"
import * as Messages from "../../src/Messages.ts"

const Note = Schema.Struct({ note: Schema.NonEmptyString })
const make = <const Name extends string>(name: Name) =>
  Form.make(name, Note).pipe(Form.withMessages(Messages.english), Leaving.withQuestion)
const PostForm = Form.withNativePost(make("PostForm"))
const OtherForm = make("OtherForm")

const Page = Html.component({ name: "Page", model: Schema.Null, message: Schema.Never }).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    Leaving.make(h, {
      view: () =>
        h.div(
          PostForm(h, {
            view: (form) =>
              form.root(h.form.attrs({ action: "/ask", target: "answer" })).children(
                Input.text(form, "note", { label: "Posted" }),
                form.submit(h.button).children("Send")
              )
          }),
          OtherForm(h, { view: (form) => form.root(h.form).children(Input.text(form, "note", { label: "Other" })) }),
          h.iframe.attrs({ name: "answer", title: "Answer" })
        )
    })
})

const warnsOnUnload = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }))

let close = () => Promise.resolve()
afterEach(() => close())

/** Whether the browser would ask at the moment the form posts. */
const open = async () => {
  const container = document.body.appendChild(document.createElement("div"))
  const scope = Scope.makeUnsafe()
  const asks: Array<boolean> = []
  const hear = (event: Event) => {
    const wouldAsk = warnsOnUnload()
    // The form cancels the ones it only checks.
    setTimeout(() => event.defaultPrevented || asks.push(wouldAsk))
  }
  window.addEventListener("submit", hear, true)
  close = async () => {
    window.removeEventListener("submit", hear, true)
    await Effect.runPromise(Scope.close(scope, Exit.void))
    container.remove()
  }
  await Effect.runPromise(BrowserHost.mountEffect(Page, {}, container).pipe(Scope.provide(scope)))
  return asks
}

const send = page.getByRole("button", { name: "Send" })

it("lets what it posts go without a question, and guards it again while the page stays", async () => {
  const asks = await open()
  await userEvent.fill(page.getByLabelText("Posted"), "one")
  expect(warnsOnUnload()).toBe(true)
  await userEvent.click(send)
  await expect.poll(() => asks).toEqual([false])
  await expect.poll(warnsOnUnload, { timeout: 3000 }).toBe(true)
})

it("guards what people change after the post at once", async () => {
  const asks = await open()
  await userEvent.fill(page.getByLabelText("Posted"), "one")
  await userEvent.click(send)
  await expect.poll(() => asks).toEqual([false])
  expect(warnsOnUnload()).toBe(false)
  await userEvent.fill(page.getByLabelText("Posted"), "two")
  expect(warnsOnUnload()).toBe(true)
})

it("still asks for the changes in another form", async () => {
  const asks = await open()
  await userEvent.fill(page.getByLabelText("Posted"), "one")
  await userEvent.fill(page.getByLabelText("Other"), "two")
  await userEvent.click(send)
  await expect.poll(() => asks).toEqual([true])
})

it("still asks when the form isn't right", async () => {
  const asks = await open()
  await userEvent.fill(page.getByLabelText("Posted"), "one")
  await userEvent.clear(page.getByLabelText("Posted"))
  await userEvent.fill(page.getByLabelText("Other"), "two")
  await userEvent.click(send)
  await expect.element(page.getByLabelText("Posted")).toHaveAttribute("aria-invalid", "true")
  expect(asks).toEqual([])
  expect(warnsOnUnload()).toBe(true)
})
