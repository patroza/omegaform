// Compile-time checks, run by `pnpm check`. Nothing here executes.
import { Schema } from "effect"
import { Html } from "effect/ui/html"
import { OmegaForm } from "../../src/index.ts"
import { rating } from "./stars.ts"

const Fields = Schema.Struct({
  name: Schema.String,
  score: Schema.Number,
  agreed: Schema.Boolean,
  size: Schema.Literals(["S", "M"]),
  topics: Schema.Array(Schema.Literals(["a", "b"]))
})

const { part, small } = OmegaForm

const Text = small({ inputs: { string: part.text, textarea: part.textarea } }).make("Text", Fields)
const Most = small({
  inputs: {
    string: part.text,
    number: part.number,
    boolean: part.checkbox,
    radio: part.radio,
    checkboxes: part.checkboxes,
    rating: part.numeric(rating)
  },
  errors: part.errors,
  status: part.status,
  fields: part.fields,
  rows: part.rows
}).make("Most", Fields)

// @ts-expect-error the error list isn't named
export const { Errors: noErrors } = Text
// @ts-expect-error the status isn't named
export const { Status: noStatus } = Text
export const { Errors, Status } = Most

export const Page = Html.component({ name: "Page", model: Schema.Null, message: Schema.Never }).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    h.div(
      Text.Form(h, {
        // @ts-expect-error rows aren't named
        view: ({ array, root }) => root(h.form).children(array === undefined ? "" : "rows")
      }),
      Text.Form(h, {
        // @ts-expect-error `field` isn't named
        view: ({ field, root }) => root(h.form).children(field === undefined ? "" : "field")
      }),
      Most.Form(h, {
        view: ({ field, root }) => root(h.form).children(field("name").input(h.input))
      }),
      Most.Form(h, {
        view: ({ array, root }) => root(h.form).children(array("topics").add(h.button))
      }),

      Text.Input(h, "name"),
      Text.Input(h, "name", { kind: "textarea", attrs: { rows: "4" } }),
      // @ts-expect-error no such field
      Text.Input(h, "nam"),
      // @ts-expect-error no input for numbers
      Text.Input(h, "score"),
      // @ts-expect-error no input for yes or no
      Text.Input(h, "agreed"),
      // @ts-expect-error no input for a choice
      Text.Input(h, "size"),
      // @ts-expect-error no input for several choices
      Text.Input(h, "topics"),
      // @ts-expect-error the number input isn't named
      Text.Input(h, "score", { kind: "number" }),

      Most.Input(h, "score", { min: 1 }),
      Most.Input(h, "score", { kind: "rating" }),
      Most.Input(h, "agreed"),
      Most.Input(h, "size"),
      Most.Input(h, "topics")
    )
})

export const cases = () => {
  // @ts-expect-error a name of a built-in asks for its value
  small({ inputs: { number: part.text } })
  Text.write("name", "Ada")
  // @ts-expect-error the wrong type
  Text.write("score", "a")
}
