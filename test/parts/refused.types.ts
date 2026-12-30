// Compile-time checks, run by `pnpm check`. Nothing here executes.
import { Schema } from "effect"
import { Command } from "effect/ui"
import type { Html } from "effect/ui/html"
import { checked } from "../../src/parts/blur.ts"
import { make } from "../../src/parts/core.ts"
import { field } from "../../src/parts/field.ts"
import { frame } from "../../src/parts/frame.ts"
import { errors } from "../../src/parts/list.ts"
import { number } from "../../src/parts/number.ts"
import { isSaving, Rejected, saving, submit } from "../../src/parts/saving.ts"
import { english } from "../../src/parts/words.ts"

const schema = Schema.Struct({ name: Schema.String, count: Schema.Finite, on: Schema.Boolean })

class Save extends Command.Service<Save>()("Save", { error: Rejected }) {}

const Bare = make("Bare", schema)
const Saves = make("Saves", schema, saving(() => Save.make()))

export const bare = (h: Html.H<never>) =>
  Bare.Form(h, {
    view: ({ form }) => {
      // @ts-expect-error the form has no `saving`
      submit(form)
      // @ts-expect-error the form has no `saving`
      isSaving(form)
      // @ts-expect-error no such field
      field(form, "nam")
      // @ts-expect-error a number isn't a text box: that is `number`
      field(form, "count").control(h.input)
      // @ts-expect-error a yes or no isn't a text box
      field(form, "on").control(h.input)
      const name = field(form, "name")
      // @ts-expect-error nobody brings the words of an error
      frame(h, name, { label: "Name" }, () => null)
      // @ts-expect-error nobody brings the words of an error
      errors(h, form, { title: "Check", labels: {} })
      const [issue] = name.issues
      // @ts-expect-error an issue has no words, so it can't be shown as it is
      const shown: string | undefined = issue?.issue
      return h.div(
        shown,
        issue && english(issue),
        checked(form, "name", name.control)(h.input),
        number(form, field(form, "count"))(h.input)
      )
    }
  })

// @ts-expect-error the schema has no such values to save
export const wrong = make("Wrong", schema, saving((_: { readonly other: string }) => Save.make()))

export const saves = (h: Html.H<never>) =>
  Saves.Form(h, { view: ({ form }) => h.div(submit(form)(h.button), String(isSaving(form))) })
