import type { View as Handle } from "../Form.ts"
import { Predicate } from "effect"
import type { View } from "effect/ui"
import { wired } from "../../form/wired.ts"
import { type At, get, type Path } from "../../core/path.ts"
import { type Any, type Issue, write } from "./core.ts"

export interface Field<V> {
  readonly path: string
  readonly value: V | undefined
  /** The id of the control, for its label's `for` attribute. */
  readonly id: string
  readonly issues: ReadonlyArray<Issue>
  /** The message that writes the field. */
  readonly change: (value: V | undefined) => ReturnType<typeof write>
  /** Wires an `<input>`, a `<textarea>` or a `<select>` of the page: `field(form, "name").control(h.input)`. */
  readonly control: [NonNullable<V>] extends [string] ? Control : never
}

type Control = View.Part<"input" | "textarea" | "select", []>

// SAFETY: the three take the same attributes and events here, which TypeScript can't tell of their union.
const textual: "input" = ["input", "textarea", "select"] as never

/** One field by its path alone. `field` says what it holds. */
export const fieldAt = (form: Any, path: string) => {
  const value = get(form.values, path)
  const issues = form.issues.filter((one) => one.path === path)
  const id = form.idOf(path)
  const change = ({ value }: { readonly value: string }) => write(path, value)
  const control = form.own.part(textual, (b) =>
    b.attrs(wired({ id, issues, path }))
      .value(Predicate.isString(value) ? value : "")
      .on("input", change)
      .on("change", change))
  // SAFETY: see `textual`.
  return { path, value, id, issues, control: control as Control }
}

/** One field, for markup of your own. You draw its label and its error: `frame` does both. */
export const field = <T, E, Has extends string, const P extends Path<E>>(
  form: Handle<T, E, Has>,
  path: P
): Field<At<E, P>> =>
  // SAFETY: the draft starts from the schema and is written only at its paths, so `path` holds what the schema says.
  ({ ...fieldAt(form, path), change: (next: At<E, P> | undefined) => write(path, next) }) as never
