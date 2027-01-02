import { isNowhere } from "../core/form/row-edits.ts"
import { type At, type Path, segments } from "../core/path.ts"
import type { Initial } from "../core/shape.ts"
import { ask, change, type Message, type Step, within } from "./form.ts"
import type { Fields } from "./types.ts"

/** `byPage`, so that a form doesn't take it for somebody who is writing. */
const byPage = true

const put: Step<Parameters<typeof change>[1]> = /* @__PURE__ */ within((model, edit, form) => {
  if (isNowhere(form.ast, model.draft, edit.path)) return { model }
  const opened = { ...edit, value: form.open?.(edit.value) ?? edit.value }
  return form.branch !== undefined && segments(edit.path).at(-1) === "_tag"
    ? form.branch(model, opened, form)
    : change(model, opened, form)
})

export const writing = <V>(path: string, value: V): Message => ask(put, { path, value, byPage })

/**
 * The message that writes a field from another component, which is drawn in the view of the form. It counts as an edit.
 * The `path` of a row goes on leading to that row when others go.
 *
 * **Example** (A button that fills in a city)
 *
 * ```ts
 * update: ($) => $.send(AddressForm, Form.write(AddressForm, "city", "Roma"))
 * ```
 */
// `P extends Path<E>` would stop TypeScript on a 1000-field schema (TS2589).
export const write = <Name extends string, E, const P extends string = Path<E>>(
  _form: Fields<Name, E>,
  path: P & Path<E>,
  value: Initial<At<E, P>>
): Message => writing(path, value)
