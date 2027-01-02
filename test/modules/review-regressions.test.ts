import { assert, describe, it, layer } from "@effect/vitest"
import { Deferred, Effect, Layer, Redacted, Result, Schema, SchemaTransformation } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html, HtmlServer } from "effect/ui/html"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import * as AutoGen from "../../src/AutoGen.ts"
import * as Draft from "../../src/Draft.ts"
import * as Form from "../../src/Form.ts"
import * as Input from "../../src/Input.ts"
import * as Messages from "../../src/Messages.ts"
import * as Posted from "../../src/Posted.ts"
import * as Rows from "../../src/Rows.ts"
import { failed } from "../../src/form/save.ts"
import { OmegaForm } from "../../src/index.ts"

const btn = (name: string) => HtmlLocator.role("button", { name })
const box = (name: string) => HtmlLocator.role("textbox", { name })

describe("PR #21 review regressions", () => {
  // Item 1: A retry after a refused save goes back to an old initial
  layer(TestHost.layer(), { buildPerTest: true })((it) => {
    it.effect("1. retry after a refused save uses the new answer, not the stale initial", () =>
      Effect.gen(function*() {
        const Record = Schema.Struct({ name: Schema.NonEmptyString, revision: Schema.Finite })
        let gate = Deferred.makeUnsafe<typeof Record.Type, OmegaForm.Rejected>()
        class SaveRecord extends Command.Service<SaveRecord>()("SaveRecord1", {
          args: { value: Schema.toType(Record) },
          success: Schema.toType(Record),
          error: OmegaForm.Rejected
        }) {
          static readonly layer = Layer.fresh(this.toLayer(() => Effect.suspend(() => Deferred.await(gate))))
        }
        const form = OmegaForm.make("RetryForm", Record, {
          save: (value) => SaveRecord.make({ value }),
          followInitial: (saved) => saved
        })
        const Loaded = UiSchema.TaggedEnum({ Loaded: { name: Schema.String, revision: Schema.Finite } })
        const Page = Html.component({ name: "Page1", model: Record, message: Loaded }).make({
          init: () => ({ name: "first", revision: 1 }),
          update: (_, next) => next,
          view: (h, record) =>
            h.div(
              h.button.on("click", Loaded.Loaded({ name: "second", revision: 2 })).children("Load2"),
              form.Form(h, {
                props: { initial: { ...record } },
                view: ({ root, submit, values }) =>
                  root(h.form).children(
                    form.Input(h, "name"),
                    form.Errors(h),
                    h.output.attr("data-out", "1").children(`${values.name}:${JSON.stringify(values.revision)}`),
                    submit(h.button).children("Save")
                  )
              })
            )
        })
        const play = yield* HtmlPlay.make(Page, {}).pipe(Effect.provide(SaveRecord.layer))
        yield* play.type(box("Name"), "second")
        yield* play.click(btn("Save"))
        // While saving, initial becomes revision 2
        yield* play.click(btn("Load2"))
        // First save is refused
        yield* Deferred.fail(gate, new OmegaForm.Rejected({ errors: [{ path: "", message: "Conflict" }] }))
        yield* play.expect(Locator.text("Conflict")).toHaveCount(1)
        // Retry with "third"; server answers revision 3
        gate = Deferred.makeUnsafe()
        yield* play.type(box("Name"), "third")
        yield* play.click(btn("Save"))
        yield* Deferred.succeed(gate, { name: "third", revision: 3 })
        yield* play.expect(Locator.attr("data-out", "1")).toHaveText("third:3")
      }))

    // Item 2: A partial answer from followInitial must not invent an omitted boolean
    it.effect("2. partial answer from followInitial blocks next save for omitted boolean", () =>
      Effect.gen(function*() {
        const User = Schema.Struct({ name: Schema.NonEmptyString, admin: Schema.Boolean })
        const saved: Array<typeof User.Type> = []
        class SaveUser extends Command.Service<SaveUser>()("SaveUser2", {
          args: { value: Schema.toType(User) },
          success: Schema.Struct({ name: Schema.String }),
          error: OmegaForm.Rejected
        }) {
          static readonly layer = Layer.fresh(this.toLayer(({ value }) =>
            Effect.sync(() => {
              saved.push(value)
              return { name: value.name }
            })
          ))
        }
        const form = OmegaForm.make("PartialAnswerForm", User, {
          save: (value) => SaveUser.make({ value }),
          followInitial: (answer) => answer
        })
        const Page = Html.component({ name: "Page2", model: Schema.Null, message: Schema.Never }).make({
          init: () => null,
          update: ($) => $.model,
          view: (h) =>
            form.Form(h, {
              props: { initial: { name: "Ada", admin: true } },
              view: ({ root, submit }) =>
                root(h.form).children(form.AutoGen(h, { omit: ["admin"] }), submit(h.button).children("Save"))
            })
        })
        const play = yield* HtmlPlay.make(Page, {}).pipe(Effect.provide(SaveUser.layer))
        yield* play.click(btn("Save"))
        yield* Effect.yieldNow
        assert.deepStrictEqual(saved, [{ name: "Ada", admin: true }])
        // Next save: answer omitted admin, so admin must not be invented as false
        yield* play.click(btn("Save"))
        yield* Effect.yieldNow
        assert.deepStrictEqual(saved, [{ name: "Ada", admin: true }])
      }))

    // Item 3: A failed submit must not make blanks count as given
    it.effect("3. failed submit does not make blanks count as given when field is later omitted", () =>
      Effect.gen(function*() {
        const User = Schema.Struct({ name: Schema.NonEmptyString, admin: Schema.Boolean })
        const saved: Array<typeof User.Type> = []
        const form = OmegaForm.make("FailedBlankForm", User)
        const Toggle = UiSchema.TaggedEnum({ Hide: {} })
        const Page = Html.component({ name: "Page3", model: Schema.Boolean, message: Toggle }).make({
          init: () => false,
          update: () => true,
          view: (h, omitAdmin) =>
            h.div(
              h.button.on("click", Toggle.Hide()).children("Omit"),
              form.Form(h, {
                onEmit: {
                  Submitted: ({ value }) => {
                    saved.push(value)
                    return undefined
                  }
                },
                view: ({ root, submit }) =>
                  root(h.form).children(
                    form.AutoGen(h, omitAdmin ? { omit: ["admin"] } : {}),
                    submit(h.button).children("Save")
                  )
              })
            )
        })
        const play = yield* HtmlPlay.make(Page, {})
        // Submit empty form (fails validation)
        yield* play.click(btn("Save"))
        // Omit admin, fill name, submit: must be blocked
        yield* play.click(btn("Omit"))
        yield* play.type(box("Name"), "Ada")
        yield* play.click(btn("Save"))
        assert.deepStrictEqual(saved, [])
      }))

    // Item 4: Late write after reset does not hit a newly added row in an optional list
    it.effect("4. reset of optional list does not reuse row keys", () =>
      Effect.gen(function*() {
        const Tagged = Schema.Struct({ tags: Schema.optionalKey(Schema.Array(Schema.String)) })
        const form = OmegaForm.make("ResetRowKeyForm", Tagged)
        let remembered = ""
        const WriteOld = Html.component({
          name: "WriteOld4",
          model: Schema.Null,
          message: UiSchema.TaggedEnum({ Fire: {} })
        }).make({
          init: () => null,
          update: ($) => $.send(form.Form, form.write(remembered as "tags.0", "stale")),
          view: (h) => h.button.attr("type", "button").on("click", { _tag: "Fire" }).children("WriteOld")
        })
        const Page = Html.component({ name: "Page4", model: Schema.Null, message: Schema.Never }).make({
          init: () => null,
          update: ($) => $.model,
          view: (h) =>
            form.Form(h, {
              view: ({ array, reset, root, values }) => {
                const list = array("tags")
                if (remembered === "" && list.rows[0] !== undefined) remembered = list.rows[0].path
                return root(h.form).children(
                  list.add(h.button).children("Add"),
                  reset(h.button).children("Reset"),
                  WriteOld(h, {}),
                  h.output.attr("data-out", "4").children(JSON.stringify(values.tags ?? null))
                )
              }
            })
        })
        const play = yield* HtmlPlay.make(Page, {})
        yield* play.click(btn("Add"))
        assert.isNotEmpty(remembered)
        yield* play.click(btn("Reset"))
        yield* play.click(btn("Add"))
        yield* play.click(btn("WriteOld"))
        yield* play.expect(Locator.attr("data-out", "4")).toHaveText('[""]')
      }))

    // Item 5 & 6: Date validation for 2024-02 and 2024-02-31 without any Input
    it.effect("5 & 6. refuses 2024-02 and 2024-02-31 even when OmegaForm draws no Input", () =>
      Effect.gen(function*() {
        const Event = Schema.Struct({ day: Schema.DateFromString })
        const form = OmegaForm.make("DateForm", Event)
        const submitted: Array<Date> = []
        const pageOf = (day: string) =>
          Html.component({ name: `DatePage_${day}`, model: Schema.Null, message: Schema.Never }).make({
            init: () => null,
            update: ($) => $.model,
            view: (h) =>
              form.Form(h, {
                props: { initial: { day } },
                onEmit: {
                  Submitted: ({ value }) => {
                    submitted.push(value.day)
                    return undefined
                  }
                },
                view: ({ root, submit }) => root(h.form).children(submit(h.button).children("Save"))
              })
          })
        const p1 = yield* HtmlPlay.make(pageOf("2024-02"), {})
        yield* p1.click(btn("Save"))
        const p2 = yield* HtmlPlay.make(pageOf("2024-02-31"), {})
        yield* p2.click(btn("Save"))
        assert.deepStrictEqual(submitted, [])
        assert.isFalse(OmegaForm.read(form, new URLSearchParams("day=2024-02")).ok)
        assert.isFalse(OmegaForm.read(form, new URLSearchParams("day=2024-02-31")).ok)
      }))

    // Item 8: write("pet._tag", "Dog") fills in the new branch
    it.effect("8. write on union _tag fills in the new branch defaults", () =>
      Effect.gen(function*() {
        const Pet = Schema.Union([
          Schema.TaggedStruct("Cat", { lives: Schema.Finite }),
          Schema.TaggedStruct("Dog", { friendly: Schema.Boolean })
        ])
        const Owner = Schema.Struct({ pet: Pet })
        const form = OmegaForm.make("WriteBranchForm", Owner)
        const submitted: Array<typeof Owner.Type> = []
        const Switch = Html.component({
          name: "Switch8",
          model: Schema.Null,
          message: UiSchema.TaggedEnum({ Go: {} })
        }).make({
          init: () => null,
          update: ($) => $.send(form.Form, form.write("pet._tag", "Dog")),
          view: (h) => h.button.attr("type", "button").on("click", { _tag: "Go" }).children("ToDog")
        })
        const Page = Html.component({ name: "Page8", model: Schema.Null, message: Schema.Never }).make({
          init: () => null,
          update: ($) => $.model,
          view: (h) =>
            form.Form(h, {
              props: { initial: { pet: { _tag: "Cat", lives: 9 } } },
              onEmit: {
                Submitted: ({ value }) => {
                  submitted.push(value)
                  return undefined
                }
              },
              view: ({ root, submit }) => root(h.form).children(Switch(h, {}), submit(h.button).children("Save"))
            })
        })
        const play = yield* HtmlPlay.make(Page, {})
        yield* play.click(btn("ToDog"))
        yield* play.click(btn("Save"))
        assert.deepStrictEqual(submitted, [{ pet: { _tag: "Dog", friendly: false } }])
      }))

    // Item 9: write("pw", Redacted.make("abc")) unwraps Redacted
    it.effect("9. write unwraps Redacted values", () =>
      Effect.gen(function*() {
        const Auth = Schema.Struct({ pw: Schema.Redacted(Schema.NonEmptyString) })
        const form = OmegaForm.make("WriteRedactedForm", Auth)
        const submitted: Array<string> = []
        const Fill = Html.component({
          name: "Fill9",
          model: Schema.Null,
          message: UiSchema.TaggedEnum({ Go: {} })
        }).make({
          init: () => null,
          update: ($) => $.send(form.Form, form.write("pw", Redacted.make("abc"))),
          view: (h) => h.button.attr("type", "button").on("click", { _tag: "Go" }).children("FillPw")
        })
        const Page = Html.component({ name: "Page9", model: Schema.Null, message: Schema.Never }).make({
          init: () => null,
          update: ($) => $.model,
          view: (h) =>
            form.Form(h, {
              onEmit: {
                Submitted: ({ value }) => {
                  submitted.push(Redacted.value(value.pw))
                  return undefined
                }
              },
              view: ({ root, submit }) => root(h.form).children(Fill(h, {}), submit(h.button).children("Save"))
            })
        })
        const play = yield* HtmlPlay.make(Page, {})
        yield* play.click(btn("FillPw"))
        yield* play.click(btn("Save"))
        assert.deepStrictEqual(submitted, ["abc"])
      }))

    // Item 10: Adding a row in an absent optional struct fills in its other fields
    it.effect("10. adding a row in an absent optional struct initializes sibling fields", () =>
      Effect.gen(function*() {
        const Group = Schema.Struct({
          group: Schema.optionalKey(Schema.Struct({ people: Schema.Array(Schema.String), flag: Schema.Boolean }))
        })
        const form = OmegaForm.make("AbsentGroupForm", Group)
        const submitted: Array<typeof Group.Type> = []
        const Page = Html.component({ name: "Page10", model: Schema.Null, message: Schema.Never }).make({
          init: () => null,
          update: ($) => $.model,
          view: (h) =>
            form.Form(h, {
              onEmit: {
                Submitted: ({ value }) => {
                  submitted.push(value)
                  return undefined
                }
              },
              view: ({ array, root, submit }) =>
                root(h.form).children(array("group.people").add(h.button).children("Add"), submit(h.button).children("Save"))
            })
        })
        const play = yield* HtmlPlay.make(Page, {})
        yield* play.click(btn("Add"))
        yield* play.click(btn("Save"))
        assert.deepStrictEqual(submitted, [{ group: { people: [""], flag: false } }])
      }))

    // Item 11: Changed initial without followInitial still allows submitting omitted boolean
    it.effect("11. changed initial without followInitial keeps original blank as given", () =>
      Effect.gen(function*() {
        const Doc = Schema.Struct({ name: Schema.NonEmptyString, flag: Schema.Boolean })
        const form = OmegaForm.make("InitialChangeForm", Doc)
        const submitted: Array<typeof Doc.Type> = []
        const Flip = UiSchema.TaggedEnum({ Flip: {} })
        const Page = Html.component({ name: "Page11", model: Schema.Boolean, message: Flip }).make({
          init: () => false,
          update: () => true,
          view: (h, flag) =>
            h.div(
              h.button.on("click", Flip.Flip()).children("Flip"),
              form.Form(h, {
                props: { initial: { name: "Ada", flag } },
                onEmit: {
                  Submitted: ({ value }) => {
                    submitted.push(value)
                    return undefined
                  }
                },
                view: ({ root, submit }) =>
                  root(h.form).children(form.AutoGen(h, { omit: ["flag"] }), submit(h.button).children("Save"))
              })
            )
        })
        const play = yield* HtmlPlay.make(Page, {})
        yield* play.click(btn("Flip"))
        yield* play.click(btn("Save"))
        assert.deepStrictEqual(submitted, [{ name: "Ada", flag: false }])
      }))

    // Item 12: After a post with errors, omitted boolean from initial is still given
    it.effect("12. posted form with errors keeps initial blank as given when drawn with from", () =>
      Effect.gen(function*() {
        const Doc = Schema.Struct({ name: Schema.NonEmptyString, flag: Schema.Boolean })
        const form = OmegaForm.make("PostedBlankForm", Doc)
        const posted = OmegaForm.read(form, [["name", ""]], { initial: { flag: false } })
        assert.isFalse(posted.ok)
        const submitted: Array<typeof Doc.Type> = []
        const Page = Html.component({ name: "Page12", model: Schema.Null, message: Schema.Never }).make({
          init: () => null,
          update: ($) => $.model,
          view: (h) =>
            form.Form(h, {
              props: { from: posted.state },
              onEmit: {
                Submitted: ({ value }) => {
                  submitted.push(value)
                  return undefined
                }
              },
              view: ({ root, submit }) =>
                root(h.form).children(form.AutoGen(h, { omit: ["flag"] }), submit(h.button).children("Save"))
            })
        })
        const play = yield* HtmlPlay.make(Page, {})
        yield* play.type(box("Name"), "Ada")
        yield* play.click(btn("Save"))
        assert.deepStrictEqual(submitted, [{ name: "Ada", flag: false }])
      }))

    // Item 13: A list in a row drawn by one control receives its errors
    it.effect("13. list inside a row drawn by one control receives item errors", () =>
      Effect.gen(function*() {
        const Team = Schema.Struct({
          people: Schema.Array(Schema.Struct({ tags: Schema.Array(Schema.NonEmptyString) }))
        })
        const seen: Array<ReadonlyArray<string>> = []
        const tagList = OmegaForm.renderer<ReadonlyArray<string>>((h, field) => {
          seen.push(field.errors)
          return field.wrap(h.p.attr("data-errs", "13").children(field.errors.join("|")))
        })
        const base = OmegaForm.init({ inputs: { tagList } })
        const form = base.make("RowTagsForm", Team)
        const Page = Html.component({ name: "Page13", model: Schema.Null, message: Schema.Never }).make({
          init: () => null,
          update: ($) => $.model,
          view: (h) =>
            form.Form(h, {
              props: { initial: { people: [{ tags: [""] }] } },
              view: ({ array, root, submit }) =>
                root(h.form).children(
                  array("people").rows.map((person) =>
                    person.root(h.fieldset).children(
                      person.title(h.legend).children(`Person ${person.index + 1}`),
                      form.Input(h, `${person.path}.tags`, { kind: "tagList" })
                    )
                  ),
                  submit(h.button).children("Save")
                )
            })
        })
        const play = yield* HtmlPlay.make(Page, {})
        yield* play.click(btn("Save"))
        assert.isAbove(seen.at(-1)?.length ?? 0, 0)
      }))

    // Item 14 & 15: Refusal at tags.0 reaches tags control; renderer gets all errors on a field
    it.effect("14 & 15. refusal at tags.0 reaches tags control and renderer gets multiple errors", () =>
      Effect.gen(function*() {
        const Post = Schema.Struct({
          title: Schema.NonEmptyString,
          tags: Schema.Array(Schema.String)
        })
        class SavePost extends Command.Service<SavePost>()("SavePost14", {
          args: { value: Schema.toType(Post) },
          error: OmegaForm.Rejected
        }) {
          static readonly layer = Layer.fresh(this.toLayer(() =>
            Effect.fail(
              new OmegaForm.Rejected({
                errors: [
                  { path: "title", message: "Taken" },
                  { path: "title", message: "Invalid" },
                  { path: "tags.0", message: "Bad tag" }
                ]
              })
            )
          ))
        }
        const multiText = OmegaForm.renderer<string>((h, field) =>
          field.wrap(h.p.attr("data-title-errs", "1").children(field.errors.join("|")))
        )
        const multiTags = OmegaForm.renderer<ReadonlyArray<string>>((h, field) =>
          field.wrap(h.p.attr("data-tags-errs", "1").children(field.errors.join("|")))
        )
        const form = OmegaForm.init({ inputs: { multiText, multiTags } }).make("MultiErrForm", Post, {
          save: (value) => SavePost.make({ value })
        })
        const Page = Html.component({ name: "Page14", model: Schema.Null, message: Schema.Never }).make({
          init: () => null,
          update: ($) => $.model,
          view: (h) =>
            form.Form(h, {
              props: { initial: { title: "Hi", tags: ["a"] } },
              view: ({ root, submit }) =>
                root(h.form).children(
                  form.Input(h, "title", { kind: "multiText" }),
                  form.Input(h, "tags", { kind: "multiTags" }),
                  submit(h.button).children("Save")
                )
            })
        })
        const play = yield* HtmlPlay.make(Page, {}).pipe(Effect.provide(SavePost.layer))
        yield* play.click(btn("Save"))
        yield* play.expect(Locator.attr("data-title-errs", "1")).toHaveText("Taken|Invalid")
        yield* play.expect(Locator.attr("data-tags-errs", "1")).toHaveText("Bad tag")
      }))

    // Item 16: Invalid submit preserves posted rejected error on an unedited other field
    it.effect("16. invalid submit preserves posted rejected error on unedited field", () =>
      Effect.gen(function*() {
        const Pair = Schema.Struct({ a: Schema.NonEmptyString, b: Schema.NonEmptyString })
        const form = OmegaForm.make("PostedRejectedForm", Pair)
        const posted = OmegaForm.read(form, new URLSearchParams("a=&b=ok"))
        const state = { ...posted.state, rejected: [{ path: "b", message: "Server says no" }] }
        const Page = Html.component({ name: "Page16", model: Schema.Null, message: Schema.Never }).make({
          init: () => null,
          update: ($) => $.model,
          view: (h) =>
            form.Form(h, {
              props: { from: state },
              view: ({ root, submit }) =>
                root(h.form).children(
                  form.Input(h, "a"),
                  form.Input(h, "b"),
                  submit(h.button).children("Save")
                )
            })
        })
        const play = yield* HtmlPlay.make(Page, {})
        yield* play.expect(Locator.text("Server says no")).toHaveCount(1)
        // Submit while a is still invalid: b's server rejection must remain
        yield* play.click(btn("Save"))
        yield* play.expect(Locator.text("Server says no")).toHaveCount(1)
      }))

    // Item 19: AutoGen.withInputs({ radio: Input.select }) works for a union
    it.effect("19. AutoGen.withInputs({ radio: Input.select }) renders and switches union branches", () =>
      Effect.gen(function*() {
        const Pet = Schema.Union([
          Schema.TaggedStruct("Cat", { lives: Schema.Finite }),
          Schema.TaggedStruct("Dog", { friendly: Schema.Boolean })
        ])
        const Owner = Schema.Struct({ pet: Pet })
        const OwnerForm = Form.make("OwnerSelectForm", Owner).pipe(Form.withMessages(Messages.english))
        const Own = AutoGen.withInputs({ radio: Input.select })
        const submitted: Array<typeof Owner.Type> = []
        const Page = Html.component({ name: "Page19", model: Schema.Null, message: Schema.Never }).make({
          init: () => null,
          update: ($) => $.model,
          view: (h) =>
            OwnerForm(h, {
              props: { initial: { pet: { _tag: "Cat", lives: 9 } } },
              onEmit: {
                Submitted: ({ value }) => {
                  submitted.push(value)
                  return undefined
                }
              },
              view: (form) => form.root(h.form).children(Own.fields(form), form.submit(h.button).children("Save"))
            })
        })
        const play = yield* HtmlPlay.make(Page, {})
        yield* play.change(HtmlLocator.role("combobox", { name: "Pet" }), "Dog")
        yield* play.click(btn("Save"))
        assert.deepStrictEqual(submitted, [{ pet: { _tag: "Dog", friendly: false } }])
      }))

    // Item 20: Form.withSecrets after Form.withoutUnfilledRows keeps omitting unfilled rows
    it.effect("20. Form.withSecrets after Form.withoutUnfilledRows still omits unfilled rows", () =>
      Effect.gen(function*() {
        const Vault = Schema.Struct({
          pw: Schema.Redacted(Schema.NonEmptyString),
          notes: Schema.Array(Schema.Struct({ text: Schema.NonEmptyString }))
        })
        const VaultForm = Form.make("VaultForm", Vault).pipe(
          Form.withMessages(Messages.english),
          Form.withoutUnfilledRows("all"),
          Form.withSecrets
        )
        const submitted: Array<typeof Vault.Type> = []
        const Page = Html.component({ name: "Page20", model: Schema.Null, message: Schema.Never }).make({
          init: () => null,
          update: ($) => $.model,
          view: (h) =>
            VaultForm(h, {
              props: { initial: { pw: Redacted.make("secret"), notes: [{ text: "" }] } },
              onEmit: {
                Submitted: ({ value }) => {
                  submitted.push(value)
                  return undefined
                }
              },
              view: (form) =>
                form.root(h.form).children(
                  Input.password(form, "pw"),
                  Rows.make(form, "notes").rows.map((row) =>
                    row.root(h.div).children(row.title(h.span).children("Note"), Input.text(form, `${row.path}.text`))
                  ),
                  form.submit(h.button).children("Save")
                )
            })
        })
        const play = yield* HtmlPlay.make(Page, {})
        yield* play.click(btn("Save"))
        assert.strictEqual(submitted.length, 1)
        assert.strictEqual(Redacted.value(submitted[0]!.pw), "secret")
        assert.deepStrictEqual(submitted[0]!.notes, [])
      }))

    // Smaller 3: followInitial receives the exact value save got even with two form instances
    it.effect("smaller 3. followInitial gets the same decoded value as save across two instances", () =>
      Effect.gen(function*() {
        let count = 0
        const Tagged = Schema.Struct({
          name: Schema.String.pipe(
            Schema.decodeTo(
              Schema.String,
              SchemaTransformation.transform({
                decode: (text) => `${text}#${++count}`,
                encode: (text) => text.split("#")[0] ?? text
              })
            )
          )
        })
        const gates: Array<Deferred.Deferred<string, OmegaForm.Rejected>> = []
        const sentToSave: Array<string> = []
        const seenByFollow: Array<string> = []
        class SaveTagged extends Command.Service<SaveTagged>()("SaveTaggedSmall3", {
          args: { value: Schema.toType(Tagged) },
          success: Schema.String,
          error: OmegaForm.Rejected
        }) {
          static readonly layer = Layer.fresh(this.toLayer(({ value }) =>
            Effect.suspend(() => {
              sentToSave.push(value.name)
              const gate = Deferred.makeUnsafe<string, OmegaForm.Rejected>()
              gates.push(gate)
              return Deferred.await(gate)
            })
          ))
        }
        const form = OmegaForm.make("TwoInstanceForm", Tagged, {
          save: (value) => SaveTagged.make({ value }),
          followInitial: (_answer, sent) => {
            seenByFollow.push(sent.name)
            return undefined
          }
        })
        const Page = Html.component({ name: "PageSmall3", model: Schema.Null, message: Schema.Never }).make({
          init: () => null,
          update: ($) => $.model,
          view: (h) =>
            h.div(
              form.Form(h, {
                key: "one",
                props: { initial: { name: "Ada" } },
                view: ({ root, submit }) => root(h.form).children(submit(h.button).children("Save 1"))
              }),
              form.Form(h, {
                key: "two",
                props: { initial: { name: "Grace" } },
                view: ({ root, submit }) => root(h.form).children(submit(h.button).children("Save 2"))
              })
            )
        })
        const play = yield* HtmlPlay.make(Page, {}).pipe(Effect.provide(SaveTagged.layer))
        yield* play.click(btn("Save 1"))
        yield* play.click(btn("Save 2"))
        yield* Deferred.succeed(gates[0]!, "ok")
        yield* Effect.yieldNow
        assert.strictEqual(sentToSave[0], "Ada#1")
        assert.strictEqual(seenByFollow[0], "Ada#1")
      }))
  })

  // Item 7: Numeric _tag preserves drawn marker in HTML and prevents reading old checkbox as text
  it.effect("7. numeric _tag preserves q._tag.drawn marker in HTML and Posted.read", () =>
    Effect.gen(function*() {
      const Q = Schema.Struct({
        q: Schema.Union([
          Schema.Struct({ _tag: Schema.Literal(1), answer: Schema.Boolean }),
          Schema.Struct({ _tag: Schema.Literal(2), answer: Schema.NonEmptyString })
        ])
      })
      const QForm = Form.make("NumericTagForm", Q).pipe(Form.withMessages(Messages.english), Form.withPosts)
      const Page = Html.component({ name: "Page7", model: Schema.Null, message: Schema.Never }).make({
        init: () => null,
        update: ($) => $.model,
        view: (h) =>
          QForm(h, {
            props: { initial: { q: { _tag: 1, answer: true } } },
            view: (form) => form.root(h.form).children(Input.branch(form, "q"))
          })
      })
      const { html } = yield* HtmlServer.renderToHtml(Page, {})
      assert.include(html, 'name="q._tag.drawn" value="1"')
      const read = Posted.read(QForm, new URLSearchParams("q._tag.drawn=1&q._tag=2&q.answer=on"), {
        initial: { q: { _tag: 1, answer: true } }
      })
      assert.isFalse(read.ok)
      assert.notStrictEqual((read.state.draft as { readonly q?: { readonly answer?: unknown } }).q?.answer, "on")
    }))

  // Item 17: Rejected with errors: [] does not emit a focus-moving command
  it("17. Rejected with errors: [] does not move focus to empty summary", () => {
    const Simple = Schema.Struct({ name: Schema.NonEmptyString })
    const { form } = Form.make("EmptyRejectForm", Simple).pipe(Form.withMessages(Messages.english))
    const start = form.begin({ initial: { name: "Ada" } }, form)
    const saving = { ...start, busy: true, at: { ...start.at, saving: { sent: start.draft } } }
    assert.deepStrictEqual(failed(saving, [], form).run, [])
    assert.strictEqual(failed(saving, [{ path: "", message: "No" }], form).run?.length, 1)
  })

  // Item 18: OmegaForm.read({ schema }, data) works without Form
  it("18. OmegaForm.read({ schema }, data) works without Form", () => {
    const Person = Schema.Struct({ name: Schema.NonEmptyString, pw: Schema.Redacted(Schema.NonEmptyString) })
    const read = OmegaForm.read({ schema: Person }, new URLSearchParams("name=Ada&pw=secret"))
    assert.isTrue(read.ok)
    if (read.ok) {
      assert.strictEqual(read.value.name, "Ada")
      assert.strictEqual(Redacted.value(read.value.pw), "secret")
    }
  })

  // Item 21: Draft.get(draft, "born") returns string for invalid date while Draft.check refuses it
  it("21. Draft.get returns string for 2024-02-31 while Draft.check refuses it", () => {
    const Profile = Schema.Struct({ born: Schema.DateFromString })
    const draft = Draft.make(Profile, { born: "2024-02-31" })
    assert.strictEqual(Draft.get(draft, "born"), "2024-02-31")
    assert.isTrue(Result.isFailure(Draft.check(draft)))
    const edited = Draft.set(Draft.make(Profile), "born", "2024-02-31")
    assert.strictEqual(Draft.get(edited, "born"), "2024-02-31")
    assert.isTrue(Result.isFailure(Draft.check(edited)))
  })
})
