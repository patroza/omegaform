import { SchemaAST as AST } from "effect"
import { isPendingDate, isPendingTime, pendingDate, pendingTime } from "../core/date.ts"
import { isPendingNumber, pendingNumber, tagAt } from "../core/draft.ts"
import { fullEngine } from "../core/engine.ts"
import { englishNumber, numberText, say } from "../core/messages.ts"
import { rangeOf } from "../core/meta.ts"
import { limitsOf } from "../core/number.ts"
import { optionsFor, textsFor } from "../core/options.ts"
import { child, segments } from "../core/path.ts"
import { addRowTo, removeRowFrom } from "../core/session.ts"
import { indexPath, rowPath, rows as rowsIn } from "../core/state.ts"
import { errorsFor, summaryWith, type SummaryView } from "./errors.ts"
import { fieldPartFor } from "./field-part.ts"
import { FocusErrors, FocusRejected, FocusRow } from "./form.ts"
import { autocompleteInput, autocompleteMultipleInput } from "./inputs/autocomplete.ts"
import { checkbox as checkboxInput } from "./inputs/checkbox.ts"
import { checkboxesInput } from "./inputs/checkboxes.ts"
import { dateInput } from "./inputs/date.ts"
import { multipleInput } from "./inputs/multiple.ts"
import { numberInput } from "./inputs/number.ts"
import { radioInput } from "./inputs/radio.ts"
import { rangeInput } from "./inputs/range.ts"
import { selectInput } from "./inputs/select.ts"
import { timeInput } from "./inputs/time.ts"
import { InputMessage, type Renderer } from "./renderer.ts"
import { rowPartsFor } from "./rows.ts"
import type { ErrorsPart, FieldsPart, PartOf, RowsPart, StatusPart, UnionsPart } from "./small.ts"
import { statusFor } from "./status.ts"

export {
  colorInput as color,
  emailInput as email,
  passwordInput as password,
  searchInput as search,
  stringInput as text,
  telInput as tel,
  textareaInput as textarea,
  urlInput as url
} from "./inputs/text.ts"

/** For a schema of `true` or `false`. */
export const checkbox: Renderer<boolean> = checkboxInput

const knowsNumbers: NonNullable<PartOf["knows"]> = {
  read: (ast, leaf) => AST.isNumber(ast) ? { ...leaf, type: "number", ...rangeOf(ast) } : undefined,
  english: englishNumber,
  check: (issue) => numberText(issue, String(issue.input)),
  expected: (input) =>
    say("validation.number.expected", { actualValue: isPendingNumber(input) ? input.text : String(input) })
}

const numberParts: PartOf = {
  knows: knowsNumbers,
  extras: (node, given, { label, trans }) =>
    node?.type === "number"
      ? {
          numeric: {
            ...limitsOf(node, given),
            integer: node.integer,
            decimalSeparator: trans?.("form.decimal_separator") ?? ".",
            increase: trans?.("form.increase", { label }) ?? `Increase ${label}`,
            decrease: trans?.("form.decrease", { label }) ?? `Decrease ${label}`
          }
        }
      : {},
  pending: ({ value }) => isPendingNumber(value) ? { value: undefined, pendingText: value.text } : undefined,
  messages: { pendingNumber: (text: string) => InputMessage.Changed({ value: pendingNumber(text) }) }
}

/** What a renderer of your own needs to edit a number: `number: OmegaForm.part.numeric(stars)`. */
export const numeric = <V extends number>(renderer: Renderer<V>): Renderer<V> & PartOf => ({
  ...numberParts,
  ...renderer
})

/** A number with its buttons, for `number`. */
export const number = numeric(numberInput)
/** A slider, for `range`. */
export const range = numeric(rangeInput)

const choiceParts: PartOf = {
  knows: {
    read: (_ast, leaf, literals) => literals === undefined ? undefined : { ...leaf, type: "select", options: literals }
  },
  extras: (node, given, { label, trans, value }) => {
    const options = optionsFor(node, given.options, value, trans)
    return options === undefined ? {} : { options, texts: textsFor(label, trans) }
  }
}

/** What a renderer of your own needs to choose from a list: `radio: OmegaForm.part.choice(cards)`. */
export const choice = <V>(renderer: Renderer<V>): Renderer<V> & PartOf => ({ ...choiceParts, ...renderer })

/** The same for several choices, a list in the schema. */
export const choices = <V>(renderer: Renderer<V>): Renderer<V> & PartOf => ({
  ...choiceParts,
  engine: fullEngine,
  ...renderer
})

/** What is drawn for a list of values, unless `kind` says another: register it as `radio`. */
export const radio = choice(radioInput)
export const select = choice(selectInput)
export const autocomplete = choice(autocompleteInput)
export const checkboxes = choices(checkboxesInput)
export const multiple = choices(multipleInput)
export const autocompletemultiple = choices(autocompleteMultipleInput)

const dateParts: PartOf = {
  engine: fullEngine,
  extras: (_node, _given, { trans }) => ({
    dateLabels: {
      day: trans?.("form.day") ?? "Day",
      month: trans?.("form.month") ?? "Month",
      year: trans?.("form.year") ?? "Year"
    }
  }),
  pending: ({ value: held }) =>
    isPendingDate(held)
      ? { value: undefined, pendingParts: held.parts }
      : isPendingTime(held) ? { value: undefined, pendingText: held.text } : undefined,
  messages: {
    pendingDate: (parts: Parameters<typeof pendingDate>[0]) => InputMessage.Changed({ value: pendingDate(parts) }),
    pendingTime: (text: string) => InputMessage.Changed({ value: pendingTime(text) })
  }
}

/** What a renderer of your own needs to edit a date or a time. */
export const dated = (renderer: Renderer<string>): Renderer<string> & PartOf => ({ ...dateParts, ...renderer })

export const date = dated(dateInput)
export const time = dated(timeInput)

/** `Errors` with a content of your own, as `errors` in `OmegaForm.init`. */
export const errorsWith = (view: SummaryView): ErrorsPart => ({
  errors: (name, made, classes) => errorsFor(name, made, view, classes),
  focus: FocusErrors,
  focusRejected: FocusRejected
})

/** The error list. Without it people land on the first field with an error. */
export const errors: ErrorsPart = {
  errors: (name, made, classes) => errorsFor(name, made, summaryWith(classes), classes),
  focus: FocusErrors,
  focusRejected: FocusRejected
}

/** `Status`, which tells screen readers that the form is saving, or that a row is gone. */
export const status: StatusPart = { status: statusFor }

/** `field` in the `view` of the form: the value, label and errors of a field, for markup that `Input` can't provide. */
export const fields: FieldsPart = { field: fieldPartFor }

/** Lists, with buttons to add and remove rows: `array` in the `view` of the form. It reads every schema. */
export const rows: RowsPart = {
  engine: fullEngine,
  rows: rowPartsFor,
  added: (root, decoder, before, path) => {
    const list = indexPath(before.state.rowKeys, path)
    if (list === undefined) return undefined
    const session = addRowTo(root, decoder, before, list)
    const added = rowsIn(session.state, list).at(-1)
    return {
      session,
      removed: undefined,
      focus: added && FocusRow.make({ path: rowPath(session.state.rowKeys, added.path), to: "control" })
    }
  },
  taken: (root, decoder, before, path) => {
    const gone = indexPath(before.state.rowKeys, path)
    if (gone === undefined) return undefined
    const keys = segments(gone)
    const [list, index] = [keys.slice(0, -1).reduce(child, ""), Number(keys.at(-1))]
    const session = removeRowFrom(root, decoder, before, list, index)
    const left = rowsIn(session.state, list)
    // The row that takes its place, or the one before, or the button that adds one.
    const next = left[index] ?? left.at(-1)
    return {
      session,
      removed: { path, row: index + 1, left: left.length },
      focus: FocusRow.make({
        path: rowPath(session.state.rowKeys, next?.path ?? list),
        to: next === undefined ? "add" : "row"
      })
    }
  }
}

/** Every schema `OmegaForm.make` reads: unions, with `tag` in the `view` of the form, secrets, tuples and records. */
export const unions: UnionsPart = { engine: fullEngine, tag: tagAt }
