import { Predicate } from "effect"
import { marked } from "../classes.ts"
import { type Attrs, type Builtins, type Field, renderer } from "../renderer.ts"

export const typing = { autocapitalize: "none", autocorrect: "off", spellcheck: "false" }

const textOf = ({ value }: Field<string>) => Predicate.isString(value) ? value : ""

/** Only under 20, the width browsers already use: a bigger `size` would leave a narrow page. */
const sizeOf = ({ meta }: Field<string>) =>
  meta?.type === "string" && meta.maxLength !== undefined && meta.maxLength < 20 ? `${meta.maxLength}` : undefined

const inputOf = (type: string, attributes: Attrs) =>
  renderer<string>((h, field) =>
    field.wrap(
      field.control(h.input.attrs({ ...marked(field.classes, "input"), type, size: sizeOf(field), ...attributes }))
        .value(textOf(field))
        .on("input", ({ value }) => field.change(value))
        .on("blur", field.blur())
    )
  )

// One constant each, so that a small form brings only the ones it names.
export const stringInput = inputOf("text", typing)
export const emailInput = inputOf("email", { ...typing, autocomplete: "email" })
export const passwordInput = inputOf("password", typing)
export const telInput = inputOf("tel", { ...typing, autocomplete: "tel" })
export const urlInput = inputOf("url", { ...typing, autocomplete: "url" })
export const searchInput = inputOf("search", typing)
export const colorInput = inputOf("color", { size: undefined })

export const textareaInput = renderer<string>((h, field) =>
  field.wrap(
    field.control(h.textarea.attrs({ ...marked(field.classes, "input"), ...typing }))
      .value(textOf(field))
      .on("input", ({ value }) => field.change(value))
      .on("blur", field.blur())
  )
)

export type TextKind = "string" | "email" | "password" | "textarea" | "tel" | "url" | "search" | "color" | "unknown"

export const textInputs: Pick<Builtins, TextKind> = {
  string: stringInput,
  email: emailInput,
  password: passwordInput,
  textarea: textareaInput,
  tel: telInput,
  url: urlInput,
  search: searchInput,
  color: colorInput,
  unknown: stringInput
}
