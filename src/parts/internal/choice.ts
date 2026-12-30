import type { Field } from "./field.ts"

export interface Option<V> {
  readonly value: V
  readonly label: string
}

/** The options of a field to choose from, for a `<select>`. */
export const choice = <V>(field: Field<V>, options: ReadonlyArray<Option<NonNullable<V>>>) =>
  options.map(({ label, value }) => ({ key: String(value), label, isChosen: field.value === value }))
