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

const attribute = "data-omega-form"

/** Adds or removes the error among what describes a control, in the order it is read: the tip comes last. */
const describe = (control: Element, isWrong: boolean) => {
  const [error, tip] = [`${control.id}-error`, `${control.id}-tip`]
  const ids = (control.getAttribute("aria-describedby") ?? "").split(" ").filter((id) => id !== "" && id !== error)
  if (isWrong) ids.splice(ids.includes(tip) ? ids.indexOf(tip) : ids.length, 0, error)
  if (ids.length > 0) control.setAttribute("aria-describedby", ids.join(" "))
  else control.removeAttribute("aria-describedby")
  if (isWrong) control.setAttribute("aria-invalid", "true")
  else control.removeAttribute("aria-invalid")
}

const controlsOf = (form: HTMLFormElement) =>
  [...form.elements].filter((control) => control.id !== "" && control.hasAttribute("name"))

const clear = (form: HTMLFormElement) => {
  form.querySelectorAll(`[${attribute}=error]`).forEach((error) => error.remove())
  form.querySelector("[role=alert]")?.replaceChildren()
  for (const control of controlsOf(form)) if (control.hasAttribute("aria-invalid")) describe(control, false)
}

/** Shows an error as the server's page does, so both look and read the same. */
const show = (form: HTMLFormElement, errors: ReadonlyArray<Refused>) => {
  clear(form)
  const controls = controlsOf(form)
  const whole: Array<string> = []
  for (const { message, path } of errors) {
    const control = controls.find((one) => one.getAttribute("name") === path)
    if (control === undefined) whole.push(message)
    // The first error of a field is the one it shows.
    else if (!control.hasAttribute("aria-invalid")) {
      const error = document.createElement("p")
      error.id = `${control.id}-error`
      error.setAttribute(attribute, "error")
      error.className = form.dataset["errorClass"] ?? ""
      error.textContent = message
      const around = control.closest(`[${attribute}=field] > div`) ?? control
      around.after(error)
      describe(control, true)
    }
  }
  const first = controls.find((control) => control.hasAttribute("aria-invalid"))
  if (whole.length > 0) {
    const alert = form.querySelector<HTMLElement>("[role=alert]") ?? document.createElement("div")
    alert.setAttribute("role", "alert")
    alert.tabIndex = -1
    alert.textContent = whole.join(" ")
    if (!alert.isConnected) form.prepend(alert)
    if (first === undefined) alert.focus()
  }
  if (!(first instanceof HTMLElement)) return
  // As the browser says it for its own checks: the page may open the part the control is in.
  first.dispatchEvent(new Event("invalid"))
  first.focus()
  if (document.activeElement !== first) requestAnimationFrame(() => first.focus())
}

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

const isBusy = (form: HTMLFormElement) => form.getAttribute("aria-busy") === "true"

const mark = (form: HTMLFormElement, busy: boolean) => {
  form.setAttribute("aria-busy", String(busy))
  for (const button of form.querySelectorAll("button[type=submit]")) {
    if (busy) button.setAttribute("aria-disabled", "true")
    else button.removeAttribute("aria-disabled")
    button.toggleAttribute("data-loading", busy)
  }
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
 * Sends every `Posted` form of the page without leaving it, also one that appears later. Call it once.
 *
 * The first control with an error gets an `invalid` event before the focus, so a page can open the step that it is in.
 * `data-error-class` on the form is the class of its errors.
 *
 * While a form sends, its button is busy and keeps the focus, and another submit does nothing. When no answer comes the
 * form shows its `data-failed` text. Without that text the browser posts the form by itself.
 */
export const start = (): void => {
  addEventListener("submit", (event) => {
    const { submitter, target: form } = event
    if (!(form instanceof HTMLFormElement) || !form.hasAttribute("data-omega-posted") || event.defaultPrevented) return
    event.preventDefault()
    if (!isBusy(form)) void submit(form, submitter)
  })
  // People came back with the browser's button: the page is as they left it, busy.
  addEventListener("pageshow", ({ persisted }) => {
    if (persisted) for (const form of document.forms) if (isBusy(form)) mark(form, false)
  })
}
