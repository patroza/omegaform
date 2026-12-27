import { expect, layer } from "@effect/vitest"
import { Effect, Layer, Schema } from "effect"
import { Command, Route, Router, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { OmegaForm } from "../../src/index.ts"

const button = (name: string) => HtmlLocator.role("button", { name })
const name = HtmlLocator.role("textbox", { name: "Name" })
const [discard, list, write, save, fail] = [
  button("Discard"),
  button("List"),
  button("Write"),
  button("Save"),
  button("Fail")
] as const
const question = Locator.testId("question")
const text = Locator.testId("text")
const discards = Locator.testId("discards")

const AppRoute = Route.union({ Edit: Route.make("/edit"), Home: Route.make("/"), List: Route.make("/list") })
let history = Router.memoryHistory("/")

const ProfileForm = OmegaForm.make("ProfileForm", Schema.Struct({ name: Schema.NonEmptyString }))

const EditorMessage = UiSchema.TaggedEnum({ Wrote: {}, Discarded: {}, Saved: {}, Finished: {}, Failed: {} })

/** An editor that isn't an OmegaForm. */
const Editor = Html.component({
  name: "Editor",
  model: Schema.Struct({
    text: Schema.String,
    save: Schema.Literals(["idle", "saving", "failed"]),
    discards: Schema.Finite
  }),
  message: EditorMessage
}).make({
  init: () => ({ text: "", save: "idle", discards: 0 }),
  update: {
    Wrote: ($) => $.evolve({ text: "Hello" }),
    Discarded: ($) => $.evolve({ text: "", discards: $.model.discards + 1 }),
    Saved: ($) => $.evolve({ save: "saving" }),
    Finished: ($) => $.evolve({ text: "", save: "idle" }),
    Failed: ($) => $.evolve({ save: "failed" })
  },
  view: (h, { discards, save, text }) =>
    h.div(
      h.button.on("click", EditorMessage.Wrote()).children("Write"),
      h.button.on("click", EditorMessage.Saved()).children("Save"),
      h.button.on("click", EditorMessage.Finished()).children("Finish"),
      h.button.on("click", EditorMessage.Failed()).children("Fail"),
      h.p.attr("data-testid", "text").children(text),
      h.p.attr("data-testid", "discards").children(String(discards)),
      OmegaForm.Unsaved(h, {
        props: { dirty: text !== "", saving: save === "saving", refused: save === "failed" },
        onEmit: { Discarded: () => EditorMessage.Discarded() }
      })
    )
})

const drawQuestion = <M>(h: Html.H<M>, { asking, discard }: OmegaForm.LeavingParts) =>
  asking ? h.div.attr("data-testid", "question").children(discard(h.button).children("Discard")) : null

const Page = Html.component({
  name: "Page",
  /** The editor is in a dialog, with a `Leaving` of its own. */
  props: Schema.Struct({ inDialog: Schema.Boolean }),
  model: Schema.Null,
  message: UiSchema.TaggedEnum({ FollowedLink: {} })
}).make({
  init: () => null,
  update: ($) => $.run(Router.push(AppRoute, AppRoute.List()).pipe(Command.asNoop)),
  view: (h) =>
    h.div(
      h.button.on("click", { _tag: "FollowedLink" }).children("List"),
      OmegaForm.Leaving(h, {
        view: (parts) =>
          h.div(
            ProfileForm.Form(h, {
              props: { initial: { name: "Ada" } },
              view: ({ root }) => root(h.form).children(ProfileForm.Input(h, "name"))
            }),
            h.props.inDialog
              ? OmegaForm.Leaving(h, { view: (parts) => h.div(Editor(h, {}), drawQuestion(h, parts)) })
              : Editor(h, {}),
            drawQuestion(h, parts)
          )
      })
    )
})

const layers = Layer.mergeAll(
  TestHost.layer(),
  Layer.unwrap(Effect.sync(() => {
    history = Router.memoryHistory("/")
    return Router.memory({ routes: AppRoute, history })
  }))
)

layer(layers, { buildPerTest: true })("Unsaved", (it) => {
  const open = (inDialog = false) =>
    Effect.andThen(
      Router.Router.use((router) => router.push(AppRoute.Edit())),
      HtmlPlay.make(Page, { inDialog })
    )
  const at = () => history.entries()[history.index()]

  for (const inDialog of [false, true]) {
    it.effect(`asks once for an editor and a form, ${inDialog ? "in a dialog over it" : "side by side"}`, () =>
      Effect.gen(function*() {
        const play = yield* open(inDialog)
        yield* play.type(name, "Grace")
        yield* play.click(write)
        yield* play.click(list)
        yield* play.expect(question).toHaveCount(1)
        yield* play.click(discard)
        yield* play.expect(question).toHaveCount(0)
        yield* play.expect(name).toHaveValue("Ada")
        yield* play.expect(text).toHaveText("")
        yield* play.expect(discards).toHaveText("1")
        expect(at()).toBe("/list")
      }))
  }

  it.effect("doesn't discard an editor with nothing to lose", () =>
    Effect.gen(function*() {
      const play = yield* open()
      yield* play.type(name, "Grace")
      yield* play.click(list)
      yield* play.click(discard)
      yield* play.expect(discards).toHaveText("0")
      expect(at()).toBe("/list")
    }))

  it.effect("waits for the save of an editor, without a question", () =>
    Effect.gen(function*() {
      const play = yield* open()
      yield* play.click(write)
      yield* play.click(save)
      yield* play.click(list)
      yield* play.expect(question).toHaveCount(0)
      expect(at()).toBe("/edit")
      yield* play.click(button("Finish"))
      yield* play.expect(text).toHaveText("")
      expect(at()).toBe("/list")
    }))

  it.effect("asks when the save people waited for fails", () =>
    Effect.gen(function*() {
      const play = yield* open()
      yield* play.click(save)
      yield* play.click(list)
      yield* play.click(fail)
      yield* play.expect(question).toHaveCount(1)
      expect(at()).toBe("/edit")
    }))
})
