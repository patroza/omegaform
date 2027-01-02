import type { Html } from "effect/ui/html"
import { OmegaForm } from "@omega-effect/form"

// Proves inferred return types containing `OmegaForm.InputMessage` emit portable declarations (no TS2883).
export const rawBox = (h: Html.H<OmegaForm.InputMessage>, field: OmegaForm.Field<string>) =>
  field.control(h.input)
    .value(field.value ?? "")
    .on("input", ({ value }) => field.change(value))
    .on("blur", field.blur())

export const box = (h: Html.H<OmegaForm.InputMessage>, field: OmegaForm.Field<string>) =>
  field.wrap(rawBox(h, field))

export const custom = OmegaForm.renderer<string>(box)
