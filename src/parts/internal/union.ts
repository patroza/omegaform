import type { View as Handle } from "../Form.ts"
import { type At, child, type Path } from "../../core/path.ts"
import type { Tagged, TagOf } from "../../core/shape.ts"
import type {  } from "./core.ts"
import type { Option } from "./choice.ts"
import { type Field, field } from "./field.ts"

type Tag<E, P extends string> = TagOf<NonNullable<At<E, P>>>["_tag"] & string

export interface Union<Name extends string> {
  /** The branch it is on, or `undefined` before people choose one. */
  readonly tag: Name | undefined
  /** The field that says the branch: `frame` draws it. */
  readonly field: Field<Name>
  /** Every branch, for a `<select>`, radio buttons or cards of your own. */
  readonly options: ReadonlyArray<{ readonly key: Name; readonly label: string; readonly isChosen: boolean }>
}

/**
 * The branches of a union with a `_tag`: `union(form, "contact", { Email: "By email", Phone: "By phone" })`. Draw the
 * fields of the branch it is on. Another branch starts empty, except for what people wrote in a field both have.
 */
export const union = <T, E, Has extends string, const P extends Path<E>>(
  form: Handle<T, E, Has>,
  path: P & Tagged<E, P>,
  labels: { readonly [Name in Tag<E, P>]: string }
): Union<Tag<E, P>> => {
  const at = child(path, "_tag")
  const issues = form.issues.flatMap((one) => one.path === path || one.path === at ? [{ ...one, path: at }] : [])
  // The label, a link to the error and the control share the id of the whole union.
  const whole = { ...form, idOf: () => form.idOf(path), issues }
  // SAFETY: `path` holds a union with a `_tag`, so the tag has a path too.
  const own: Field<Tag<E, P>> = field(whole, at as never) as never
  // SAFETY: the keys of `labels` are the tags, by its type.
  const named: ReadonlyArray<Option<Tag<E, P>>> = Object.entries(labels)
    .map(([value, label]) => ({ value, label })) as never
  return {
    tag: named.find(({ value }) => value === own.value)?.value,
    field: own,
    options: named.map(({ label, value }) => ({ key: value, label, isChosen: own.value === value }))
  }
}
