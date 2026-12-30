import type { Field } from "./field.ts"

export interface Option<V> {
  readonly value: V
  readonly label: string
}

/** The options of a field to choose from, for a `<select>`, radio buttons or cards of your own. */
export const choice = <V>(field: Field<V>, options: ReadonlyArray<Option<NonNullable<V>>>) =>
  options.map(({ label, value }) => ({
    key: String(value),
    label,
    isChosen: field.value === value,
    /** The message that chooses it. */
    choose: field.change(value)
  }))
