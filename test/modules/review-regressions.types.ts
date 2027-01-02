import { Schema } from "effect"
import type { Html } from "effect/ui/html"
import * as Field from "../../src/Field.ts"
import * as Form from "../../src/Form.ts"
import * as Input from "../../src/Input.ts"
import * as Messages from "../../src/Messages.ts"
import * as Rows from "../../src/Rows.ts"
import { OmegaForm } from "../../src/index.ts"

const Pet = Schema.Union([
  Schema.TaggedStruct("Cat", { lives: Schema.Finite }),
  Schema.TaggedStruct("Dog", { friendly: Schema.Boolean })
])

const Owner = Schema.Struct({
  name: Schema.NonEmptyString,
  age: Schema.Finite,
  pet: Pet,
  people: Schema.Array(Schema.Struct({ name: Schema.String })),
  address: Schema.optionalKey(Schema.Struct({ city: Schema.String }))
})

const Other = Schema.Struct({ title: Schema.String })

const OwnerForm = Form.make("OwnerForm", Owner).pipe(Form.withMessages(Messages.english))
const RootUnionForm = Form.make("RootUnionForm", Pet).pipe(Form.withMessages(Messages.english))
const OmegaOwner = OmegaForm.make("OmegaOwner", Owner)
const OmegaOther = OmegaForm.make("OmegaOther", Other)

// Item 18: OmegaForm.read({ schema }, data) compiles; mismatched Form does not
export const readSchemaOnly = (data: OmegaForm.PostedEntries) => OmegaForm.read({ schema: Owner }, data)
export const readMatched = (data: OmegaForm.PostedEntries) => OmegaForm.read(OmegaOwner, data)
export const readMismatched = (data: OmegaForm.PostedEntries) =>
  // @ts-expect-error Form belongs to another schema
  OmegaForm.read({ schema: Owner, Form: OmegaOther.Form }, data)

// Item 22: Input.branch types (direct, form-first, path-first, root union, and invalid paths)
export const branchChecks = (h: Html.H<never>) =>
  OwnerForm(h, {
    view: (form) => {
      const boundBranch = Input.branch(form)
      const petBranch = Input.branch("pet")
      // @ts-expect-error nonexistent field
      const bad1 = Input.branch(form, "nonexistent")
      // @ts-expect-error not a union
      const bad2 = Input.branch(form, "name")
      // @ts-expect-error not a union (form-first)
      const bad3 = boundBranch("name")
      // @ts-expect-error not a union (path-first)
      const bad4 = Input.branch("name")(form)
      // @ts-expect-error nonexistent field (path-first)
      const bad5 = Input.branch("nonexistent")(form)
      void [bad1, bad2, bad3, bad4, bad5]
      return form.root(h.form).children(
        Input.branch(form, "pet"),
        boundBranch("pet"),
        petBranch(form)
      )
    }
  })

export const rootUnionBranch = (h: Html.H<never>) =>
  RootUnionForm(h, {
    view: (form) => form.root(h.form).children(Input.branch(form, ""), Input.branch(form)(""), Input.branch("")(form))
  })

// Item 23: path-first overloads check field type, not only existence
export const pathFirstChecks = (h: Html.H<never>) =>
  OwnerForm(h, {
    view: (form) => {
      const goodRows = Rows.make("people")(form)
      const goodOpt = Rows.optional("address")(form)
      const goodField = Field.make("name")(form)
      // @ts-expect-error name is not a list
      const badRows = Rows.make("name")(form)
      // @ts-expect-error name is not an optional struct
      const badOpt = Rows.optional("name")(form)
      // @ts-expect-error age is not a string
      const badField = Field.make("age")(form)
      return form.root(h.form).children(
        goodRows.add(h.button),
        goodOpt.add(h.button),
        goodField.input(h.input),
        badRows.add(h.button),
        badOpt.add(h.button),
        badField.input(h.input)
      )
    }
  })

// Smaller 2: exported InputMessage matches what change and blur return
export const checkInputMessage = (field: OmegaForm.Field<string>): ReadonlyArray<OmegaForm.InputMessage> => [
  field.change("Ada"),
  field.blur()
]
