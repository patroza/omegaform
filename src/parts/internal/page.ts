import type { Refused } from "./answer.ts"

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

/** A part that has just been asked to open takes a few frames, and a control in a closed one can't have the focus. */
const focus = (control: HTMLElement, frames: number) => {
  control.focus()
  if (document.activeElement !== control && frames > 0) requestAnimationFrame(() => focus(control, frames - 1))
}

/** Shows an error as the server's page does, so both look and read the same. */
export const show = (form: HTMLFormElement, errors: ReadonlyArray<Refused>) => {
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
  focus(first, 10)
}

export const isBusy = (form: HTMLFormElement) => form.getAttribute("aria-busy") === "true"

/** While it sends, the button is busy and keeps the focus. */
export const mark = (form: HTMLFormElement, busy: boolean) => {
  form.setAttribute("aria-busy", String(busy))
  for (const button of form.querySelectorAll("button[type=submit]")) {
    if (busy) button.setAttribute("aria-disabled", "true")
    else button.removeAttribute("aria-disabled")
    button.toggleAttribute("data-loading", busy)
  }
}
