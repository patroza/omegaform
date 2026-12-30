import type { View } from "effect/ui"
import { wired } from "../../form/wired.ts"
import { type Any, write } from "./core.ts"
import type { Field } from "./field.ts"

/** Wires a checkbox to a field that is `true` or `false`: `checkbox(form, field(form, "news"))(h.input)`. */
export const checkbox = (form: Any, { id, issues, path, value }: Field<boolean>): View.Part<"input", []> =>
  form.own.part("input", (b) =>
    b.attrs({ ...wired({ id, issues, path }), type: "checkbox" })
      .checked(value === true)
      .on("change", ({ checked }) => write(path, checked)))
