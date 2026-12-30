import type { View } from "effect/ui"
import { parseNumber } from "../core/number.ts"
import { type Any, write } from "./core.ts"
import type { Field } from "./field.ts"

/** A field of a number, also one that can be empty. */
type Numeric = Pick<Field<number | null>, "id" | "issues" | "path" | "value">

/**
 * Wires a text input to a number: `number(form, field(form, "guests"))(h.input)`. What isn't a number yet, such as
 * `1,`, stays as it was typed, and the schema refuses it on submit.
 */
export const number = (form: Any, { id, issues, path, value }: Numeric): View.Part<"input", []> =>
  form.own.part("input", (b) =>
    b.attrs({ id, name: path, type: "text", inputmode: "decimal" })
      .attr("aria-invalid", issues.length > 0 ? "true" : undefined)
      .value(value === undefined || value === null ? "" : String(value))
      .on("input", ({ value }) => write(path, value.trim() === "" ? undefined : parseNumber(value) ?? value)))
