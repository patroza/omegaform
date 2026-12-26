import { expect, layer } from "@effect/vitest"
import { Deferred, Effect, Layer, Schema } from "effect"
import { Command, Route, Router, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { OmegaForm } from "../../src/index.ts"

const button = (name: string) => HtmlLocator.role("button", { name })
const name = HtmlLocator.role("textbox", { name: "Name" })
const [stay, discard, list, write, save] = [
  button("Stay"),
  button("Discard"),
  button("List"),
  button("Write"),
  button("Save")
] as const
const question = Locator.testId("question")
const text = Locator.testId("text")
const discards = Locator.testId("discards")

const AppRoute = Route.union({ Edit: Route.make("/edit"), Home: Route.make("/"), List: Route.make("/list") })

const DeleteFailed = Schema.TaggedStruct("DeleteFailed", {})
let deleted = Deferred.makeUnsafe<void, typeof DeleteFailed.Type>()
let answer = Deferred.makeUnsafe<void, OmegaForm.Rejected>()
let history = Router.memoryHistory("/")

class DeleteDraft extends Command.Service<DeleteDraft>()("DeleteDraft", { error: DeleteFailed }) {
  static readonly layer = this.toLayer(() => Effect.suspend(() => Deferred.await(deleted)))
}
class SaveProfile extends Command.Service<SaveProfile>()("SaveProfile", { error: OmegaForm.Rejected }) {
  static readonly layer = this.toLayer(() => Effect.suspend(() => Deferred.await(answer)))
}

const Profile = Schema.Struct({ name: Schema.NonEmptyString, nick: Schema.NullOr(Schema.String) })
const ProfileForm = OmegaForm.init().make("ProfileForm", Profile, { save: () => SaveProfile.make() })

const EditorMessage = UiSchema.TaggedEnum({ Wrote: {}, Discarded: {}, Deleted: {}, FailedToDelete: {} })

/** An editor that isn't an OmegaForm. */
const Editor = Html.component({
  name: "Editor",
  props: Schema.Struct({ onDiscard: Schema.Literals(["reset", "delete", "nothing"]) }),
  model: Schema.Struct({
    text: Schema.String,
    draft: Schema.Literals(["kept", "deleting", "failed"]),
    discards: Schema.Finite
  }),
  message: EditorMessage
}).make({
  init: () => ({ text: "", draft: "kept", discards: 0 }),
  update: {
    Wrote: ($) => $.evolve({ text: "Hello" }),
    Discarded: ($) => {
      const discards = $.model.discards + 1
      if ($.props.onDiscard === "nothing") return $.evolve({ discards })
      if ($.props.onDiscard === "reset") return $.evolve({ discards, text: "" })
      return $.evolve({ discards, draft: "deleting" }).run(Command.match(DeleteDraft.make(), {
        onSuccess: () => EditorMessage.Deleted(),
        onFailure: () => EditorMessage.FailedToDelete()
      }))
    },
    Deleted: ($) => $.evolve({ text: "", draft: "kept" }),
    FailedToDelete: ($) => $.evolve({ draft: "failed" })
  },
  view: (h, { discards, draft, text }) =>
    h.div(
      h.button.on("click", EditorMessage.Wrote()).children("Write"),
      h.p.attr("data-testid", "text").children(text),
      h.p.attr("data-testid", "discards").children(String(discards)),
      OmegaForm.Unsaved(h, {
        props: { dirty: text !== "", saving: draft === "deleting", refused: draft === "failed" },
        onEmit: { Discarded: () => EditorMessage.Discarded() }
      })
    )
})

const drawProfile = <M>(h: Html.H<M>) =>
  ProfileForm.Form(h, {
    props: { initial: { name: "Ada" } },
    view: ({ root, submit }) =>
      root(h.form).children(ProfileForm.Input(h, "name"), submit(h.button).children("Save"))
  })

const drawQuestion = <M>(h: Html.H<M>, { asking, discard, stay }: OmegaForm.LeavingParts) =>
  asking
    ? h.div.attr("data-testid", "question").children(
        stay(h.button).children("Stay"),
        discard(h.button).children("Discard")
      )
    : null

const Page = Html.component({
  name: "Page",
  props: Schema.Struct({
    onDiscard: Schema.Literals(["reset", "delete", "nothing"]),
    /** The editor is in a dialog, with a `Leaving` of its own. */
    inDialog: Schema.Boolean
  }),
  model: Schema.Null,
  message: UiSchema.TaggedEnum({ FollowedLink: {} })
}).make({
  init: () => null,
  update: ($) => $.run(Router.push(AppRoute, AppRoute.List()).pipe(Command.asNoop)),
  view: (h) => {
    const { inDialog, onDiscard } = h.props
    return h.div(
      h.button.on("click", { _tag: "FollowedLink" }).children("List"),
      OmegaForm.Leaving(h, {
        view: (parts) =>
          h.div(
            drawProfile(h),
            inDialog
              ? OmegaForm.Leaving(h, {
                  view: (parts) => h.div(Editor(h, { props: { onDiscard } }), drawQuestion(h, parts))
                })
              : Editor(h, { props: { onDiscard } }),
            drawQuestion(h, parts)
          )
      })
    )
  }
})

const layers = Layer.mergeAll(
  TestHost.layer(),
  DeleteDraft.layer,
  SaveProfile.layer,
  Layer.unwrap(Effect.sync(() => {
    history = Router.memoryHistory("/")
    return Router.memory({ routes: AppRoute, history })
  }))
)

layer(layers, { buildPerTest: true })("Unsaved", (it) => {
  const open = (onDiscard: "reset" | "delete" | "nothing", inDialog = false) =>
    Effect.suspend(() => {
      deleted = Deferred.makeUnsafe()
      answer = Deferred.makeUnsafe()
      return Effect.andThen(
        Router.Router.use((router) => router.push(AppRoute.Edit())),
        HtmlPlay.make(Page, { onDiscard, inDialog })
      )
    })
  const at = () => history.entries()[history.index()]

  for (const inDialog of [false, true]) {
    it.effect(`asks once for an editor and a form, ${inDialog ? "in a dialog over it" : "side by side"}`, () =>
      Effect.gen(function*() {
        const play = yield* open("reset", inDialog)
        yield* play.type(name, "Grace")
        yield* play.click(write)
        yield* play.click(list)
        yield* play.expect(question).toHaveCount(1)
        yield* play.click(discard)
        yield* play.expect(question).toHaveCount(0)
        yield* play.expect(name).toHaveValue("Ada")
        yield* play.expect(text).toHaveText("")
        yield* play.expect(discards).toHaveText("1")
        expect(history.entries()).toEqual(["/", "/edit", "/list"])
      }))

    it.effect(`waits for the work of a discard, ${inDialog ? "in a dialog" : "on the page"}`, () =>
      Effect.gen(function*() {
        const play = yield* open("delete", inDialog)
        yield* play.click(write)
        yield* play.click(list)
        yield* play.click(discard)
        yield* play.expect(question).toHaveCount(0)
        expect(at()).toBe("/edit")
        yield* Deferred.succeed(deleted, undefined)
        yield* play.expect(text).toHaveText("")
        yield* play.expect(discards).toHaveText("1")
        yield* play.expect(question).toHaveCount(0)
        expect(at()).toBe("/list")
      }))
  }

  it.effect("asks again when the work of a discard fails, and discards again", () =>
    Effect.gen(function*() {
      const play = yield* open("delete")
      yield* play.click(write)
      yield* play.click(list)
      yield* play.click(discard)
      yield* Deferred.fail(deleted, DeleteFailed.make({}))
      yield* play.expect(question).toHaveCount(1)
      expect(at()).toBe("/edit")
      deleted = Deferred.makeUnsafe()
      yield* play.click(discard)
      yield* play.expect(question).toHaveCount(0)
      yield* Deferred.succeed(deleted, undefined)
      yield* play.expect(discards).toHaveText("2")
      expect(at()).toBe("/list")
    }))

  it.effect("keeps the question for an editor that never becomes clean", () =>
    Effect.gen(function*() {
      const play = yield* open("nothing")
      yield* play.click(write)
      yield* play.click(list)
      yield* play.click(discard)
      yield* play.expect(discards).toHaveText("1")
      yield* play.expect(question).toHaveCount(1)
      expect(at()).toBe("/edit")
      yield* play.click(stay)
      yield* play.expect(question).toHaveCount(0)
      yield* play.expect(text).toHaveText("Hello")
    }))

  it.effect("doesn't discard an editor with nothing to lose", () =>
    Effect.gen(function*() {
      const play = yield* open("reset")
      yield* play.type(name, "Grace")
      yield* play.click(list)
      yield* play.click(discard)
      yield* play.expect(discards).toHaveText("0")
      expect(at()).toBe("/list")
    }))

  it.effect("waits for an editor and for the save of a form", () =>
    Effect.gen(function*() {
      const play = yield* open("delete")
      yield* play.type(name, "Grace")
      yield* play.click(write)
      yield* play.click(list)
      yield* play.click(save)
      yield* play.expect(question).toHaveCount(0)
      yield* Deferred.succeed(answer, undefined)
      yield* play.expect(question).toHaveCount(1)
      yield* play.click(discard)
      yield* Deferred.succeed(deleted, undefined)
      yield* play.expect(text).toHaveText("")
      expect(at()).toBe("/list")
    }))
})
