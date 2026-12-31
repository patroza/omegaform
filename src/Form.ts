/**
 * Forms from a Schema.
 *
 * **Example** (A form with one field)
 *
 * ```ts
 * const NameForm = Form.make("NameForm", Schema.Struct({ name: Schema.NonEmptyString }))
 *
 * // In a view:
 * NameForm(h, { view: (form) => form.root(h.form).children(Input.text(form, "name")) })
 * ```
 */
import type { Schema } from "effect"
import { type Fields, formFor, nameIn } from "./ui/form.ts"
import { wrapperWith } from "./ui/wrapper.ts"

export type { Fields } from "./ui/form.ts"

/**
 * Creates a form from a name and a Schema. Call it once, at the top of a module.
 *
 * @category constructors
 */
export const make = <const Name extends string, T, E>(name: Name, schema: Schema.Codec<T, E>) => {
  const { Form } = formFor(name, schema, {}, { wrapper: wrapperWith({}), classes: {} })
  // SAFETY: the name is all a form says about its fields when the page runs. The rest is in the types.
  return Object.assign(Form, nameIn(name)) as typeof Form & Fields<Name, E>
}
