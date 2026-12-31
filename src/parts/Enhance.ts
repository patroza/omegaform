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

/** What the server says: where to go, or what is wrong. */
interface Said {
  readonly to?: string
  readonly errors?: ReadonlyArray<Refused>
}

/** `send` looks for `to` and `errors` before it believes the server. */
interface Answered extends Response {
  readonly json: () => Promise<Said>
}

const send = async (form: HTMLFormElement, button: HTMLElement | null): Promise<Said> => {
  const data = new FormData(form, button)
  const response: Answered = await fetch(form.getAttribute("action") ?? location.href, {
    method: "POST",
    headers: { accept: "application/json" },
    body: form.enctype === "multipart/form-data"
      ? data
      // A form with a file says so in its `enctype`, so here is only text.
      : new URLSearchParams([...data].flatMap(([name, value]) => value instanceof File ? [] : [[name, value]])),
    signal: AbortSignal.timeout(30_000)
  })
  if (response.redirected) return { to: response.url }
  const answer = await response.json()
  if (Array.isArray(answer.errors) || answer.to !== undefined) return answer
  throw new Error("OmegaForm: the server gave neither `errors` nor `to`")
}

const submit = async (form: HTMLFormElement, button: HTMLElement | null) => {
  mark(form, true)
  try {
    const { errors = [], to } = await send(form, button)
    // The button stays busy until the next page is there.
    if (to !== undefined) return location.assign(to)
    mark(form, false)
    show(form, errors)
  } catch {
    mark(form, false)
    const failed = form.dataset["failed"]
    if (failed === undefined) HTMLFormElement.prototype.submit.call(form)
    else show(form, [{ path: "", message: failed }])
  }
}

/**
 * Sends every `Posted` form of the page without leaving it, also one that appears later. Call it once. What it returns
 * ends it.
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
    if (event.defaultPrevented || !(form instanceof HTMLFormElement) || !("omegaPosted" in form.dataset)) return
    event.preventDefault()
    if (!isBusy(form)) void submit(form, submitter)
  }, stop)
  // People came back with the browser's button: the page is as they left it, busy.
  addEventListener("pageshow", ({ persisted }) => {
    if (persisted) for (const form of document.forms) if (isBusy(form)) mark(form, false)
  }, stop)
  return () => stop.abort()
}
