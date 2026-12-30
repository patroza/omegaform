// Compile-time checks, run by `pnpm check`. Nothing here executes.
import { Schema } from "effect"
import { Command } from "effect/ui"
import type { Html } from "effect/ui/html"
import { checked } from "../../src/parts/internal/blur.ts"
import * as Field from "../../src/parts/Field.ts"
import * as Form from "../../src/parts/Form.ts"
import { errors } from "../../src/parts/internal/list.ts"
import { number } from "../../src/parts/internal/number.ts"
import { english } from "../../src/parts/internal/words.ts"

const schema = Schema.Struct({ name: Schema.String, count: Schema.Finite, on: Schema.Boolean })

class Save extends Command.Service<Save>()("Save", { error: Form.Rejected }) {}

const Bare = Form.make("Bare", schema)
const Saves = Form.make("Saves", schema).pipe(Form.withSave(() => Save.make()))

export const bare = (h: Html.H<never>) =>
  Bare(h, {
    view: (form) => {
      // @ts-expect-error the form has no `Form.withSave`
      Form.submit(form)
      // @ts-expect-error the form has no `Form.withSave`
      Form.isSaving(form)
      // @ts-expect-error no such field
      Field.make(form, "nam")
      // @ts-expect-error a number isn't a text box: that is `number`
      Field.make(form, "count").control(h.input)
      // @ts-expect-error a yes or no isn't a text box
      Field.make(form, "on").control(h.input)
      // @ts-expect-error no such field, with the form last
      Field.make("nam")(form)
      const count: number | undefined = Field.make("count")(form).value
      // @ts-expect-error the value of a field has the type of its schema, with the form last too
      const text: string | undefined = Field.make("count")(form).value
      const name = Field.make(form, "name")
      // @ts-expect-error the field holds a number, so nobody can choose a text
      Field.choices(Field.make(form, "count"), [{ value: "one", label: "One" }])
      // @ts-expect-error nobody brings the words of an error
      Field.text(form, "name", { label: "Name" })
      // @ts-expect-error nobody brings the words of an error
      errors(h, form, { title: "Check", labels: {} })
      const [issue] = name.issues
      // @ts-expect-error an issue has no words, so it can't be shown as it is
      const shown: string | undefined = issue
      return h.div(
        shown,
        text,
        String(count),
        issue && english(issue),
        checked(form, "name", name.control)(h.input),
        number(form, Field.make(form, "count"))(h.input)
      )
    }
  })

// @ts-expect-error the schema has no such values to save
export const wrong = Form.withSave(Bare, (_: { readonly other: string }) => Save.make())

export const saves = (h: Html.H<never>) =>
  Saves(h, { view: (form) => h.div(Form.submit(form)(h.button), String(Form.isSaving(form))) })

const Talks = Bare.pipe(Form.withMessages(english))
const nam = Field.text("nam", { label: "Name" })
const count = Field.text("count", { label: "Count" })
const name = Field.text("name", { label: "Name" })

export const talks = (h: Html.H<never>) =>
  Talks(h, {
    view: (form) => {
      const text = Field.textWith(form)
      // @ts-expect-error no such field
      Field.text(form, "nam", { label: "Name" })
      // @ts-expect-error no such field, defined before the form was known
      nam(form)
      // @ts-expect-error no such field, with the form bound
      text("nam", { label: "Name" })
      // @ts-expect-error a number isn't a text box
      Field.text(form, "count", { label: "Count" })
      // @ts-expect-error a number isn't a text box, defined before the form was known
      count(form)
      // @ts-expect-error a number isn't a text box, with the form bound
      text("count", { label: "Count" })
      return h.div(
        name(form),
        text("name", { label: "Name" }),
        Field.text(form, "name", { label: "Name" }),
        Form.errors(form, { title: "Check", labels: {} }),
        Form.errors({ title: "Check", labels: {} })(form)
      )
    }
  })
