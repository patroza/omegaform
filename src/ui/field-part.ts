import { Predicate } from "effect"
import type { Component, View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { indexPath } from "../core/state.ts"
import { controlAttrs, guides, type ReadField, type Shared } from "./field.ts"

export type FieldPart = {
  readonly value: string
  readonly label: string
  readonly required: boolean
  readonly errors: ReadonlyArray<string>
  /** The input's id, for its label's `for` attribute. */
  readonly id: string
  /** The id to put on the error element: the input references it. */
  readonly errorId: string
  readonly input: View.Part<"input", []>
}

interface FieldMessages<Msg> {
  readonly changed: (path: string, value: string) => Msg
  readonly left: (path: string) => Msg
}

/** `field` in the `view` of a form. */
export const fieldPartFor = <Msg>(
  p: Pick<Component.PartsHelper<Msg, unknown, Html.Elements>, "id" | "part">,
  form: Shared,
  readField: ReadField,
  { changed, left }: FieldMessages<Msg>
) =>
  (path: string, { validateOnBlur }: { readonly validateOnBlur?: boolean | undefined } = {}): FieldPart => {
    const name = indexPath(form.state.rowKeys, path) ?? path
    const { errors, label, required, value: held } = readField(form, name)
    const value = Predicate.isString(held) ? held : ""
    const ids = { id: p.id("field", path), errorId: p.id("error", path) }
    const state = { invalid: errors.length > 0, required, hint: false, tip: false }
    return {
      value,
      label,
      required,
      errors,
      ...ids,
      input: p.part("input", (b) => {
        const control = b
          .attrs(controlAttrs(state, { ...ids, hintId: p.id("hint", path), tipId: p.id("tip", path) }, name))
          .attr("type", "text")
          .disabled(form.saving)
          .value(value)
          .on("input", ({ value }) => changed(path, value))
        return guides(path, validateOnBlur) ? control.on("blur", left(path)) : control
      })
    }
  }
