/**
 * The script of a form that the server checks: it sends the form without leaving the page and shows the answer on the
 * fields. It loads neither Effect nor the schema. Without it the browser posts the form by itself.
 *
 * **Example** (The whole script of a page)
 *
 * ```ts
 * import * as Enhance from "@omega-effect/form/Enhance"
 *
 * Enhance.start()
 * ```
 */
import type { Refused } from "./internal/answer.ts"
import { isBusy, mark, show } from "./internal/page.ts"

const isRefusal = (answer: object): answer is { readonly errors: ReadonlyArray<Refused> } =>
  "errors" in answer && Array.isArray(answer.errors)

const send = async (form: HTMLFormElement, button: HTMLElement | null) => {
  const data = new FormData(form, button)
  const response = await fetch(form.getAttribute("action") ?? location.href, {
    method: "POST",
    headers: { accept: "application/json" },
    body: form.enctype === "multipart/form-data"
      ? data
      // A form with a file says so in its `enctype`, so here is only text.
      : new URLSearchParams([...data].flatMap(([name, value]) => typeof value === "string" ? [[name, value]] : [])),
    signal: AbortSignal.timeout(30_000)
  })
  if (response.redirected) return response.url
  const answer: unknown = await response.json()
  if (typeof answer === "object" && answer !== null) {
    if (isRefusal(answer)) return answer.errors
    if ("to" in answer) return String(answer.to)
  }
  throw new Error("OmegaForm: the server gave neither `errors` nor `to`")
}

const submit = async (form: HTMLFormElement, button: HTMLElement | null) => {
  mark(form, true)
  try {
    const answer = await send(form, button)
    // The button stays busy until the next page is there.
    if (typeof answer === "string") return location.assign(answer)
    mark(form, false)
    show(form, answer)
  } catch {
    mark(form, false)
    const failed = form.dataset["failed"]
    if (failed === undefined) HTMLFormElement.prototype.submit.call(form)
    else show(form, [{ path: "", message: failed }])
  }
}

/**
 * Sends every `Posted` form of the page without leaving it, also one that appears later. Call it once. What it returns ends it.
 *
 * The first control with an error gets an `invalid` event before the focus, so a page can open the step that it is in.
 * `data-error-class` on the form is the class of its errors.
 *
 * While a form sends, its button is busy and keeps the focus, and another submit does nothing. When no answer comes the
 * form shows its `data-failed` text. Without that text the browser posts the form by itself.
 */
export const start = (): () => void => {
  const stop = new AbortController()
  addEventListener("submit", (event) => {
    const { submitter, target: form } = event
    if (!(form instanceof HTMLFormElement) || !form.hasAttribute("data-omega-posted") || event.defaultPrevented) return
    event.preventDefault()
    if (!isBusy(form)) void submit(form, submitter)
  }, stop)
  // People came back with the browser's button: the page is as they left it, busy.
  addEventListener("pageshow", ({ persisted }) => {
    if (persisted) for (const form of document.forms) if (isBusy(form)) mark(form, false)
  }, stop)
  return () => stop.abort()
}
