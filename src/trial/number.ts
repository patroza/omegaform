/** A number as people type it. Half a number stays as it is, and the schema refuses it. */
import { Predicate } from "effect"
import { formatNumber, parseNumber } from "../core/number.ts"
import type * as Public from "../Input.ts"
import { callWith, type Draw } from "./input.ts"
import { isPending, type Pending } from "./pending.ts"

const pending = (text: string): Pending => ({
  _tag: "Pending",
  text,
  problem: { key: "validation.number.expected", params: { actualValue: text } }
})

const drawNumber: Draw = (h, { blur, change, control, form, value, wrap }) => {
  const separator = form.texts("form.decimal_separator") ?? "."
  return wrap(control(h.input.attrs({ type: "text", inputmode: "decimal", autocomplete: "off", "data-omega-form": "input" }))
    .value(isPending(value) ? value.text : Predicate.isNumber(value) ? formatNumber(value, separator) : "")
    .on("input", ({ value }) => change(value.trim() === "" ? undefined : parseNumber(value) ?? pending(value)))
    .on("blur", blur()))
}

/* @__NO_SIDE_EFFECTS__ */
export const number: typeof Public.number = (...args: ReadonlyArray<unknown>) => callWith(drawNumber, args)
