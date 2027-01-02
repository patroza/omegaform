import { Effect, Option } from "effect"
import { Command, Renderer } from "effect/ui"
import { ask, fromSpec, Root, type Spec, type Step } from "./form.ts"

const post = (form: HTMLFormElement) => {
  // The form would check this submit again and keep it from the browser.
  const pass = (event: Event) => event.stopPropagation()
  form.ownerDocument.addEventListener("submit", pass, true)
  form.requestSubmit()
  form.ownerDocument.removeEventListener("submit", pass, true)
}

/** Still here: another form kept the page, or no answer has come. What people changed is unsaved again. */
const stayed: Step<undefined> = (model) => {
  const { posting, ...at } = model.at
  return { model: posting === undefined ? model : { ...model, at, baseline: posting[""] } }
}

const Post = Command.make("OmegaForm.post", {}, () =>
  Effect.gen(function*() {
    // The browser ignores a submit while it still tells of another.
    yield* Effect.yieldNow
    const form = yield* Renderer.Refs.use((refs) => refs.lookup(Root))
    if (Option.isSome(form) && "ownerDocument" in form.value) post(form.value)
    // By then the browser has asked whether people may leave.
    yield* Effect.sleep(1000)
    return ask(stayed, undefined)
  }))

/**
 * Lets the browser post the form once it is right, as it does before the code of the page has loaded: to the `action`
 * of the form, and on to the page that answers. Only what has a `name` is sent, and not the button that was pressed.
 */
export const withNativePost = <F extends { readonly form: Spec }>({ form }: F): F =>
  // SAFETY: the form takes and gives the same values.
  fromSpec({
    ...form,
    submit: (given, value, now, props) => {
      const { model, run = [], submitted } = form.submit(given, value, now, props)
      if (submitted === undefined) return { model, run }
      const { at, baseline, draft } = model
      return {
        // What is being posted counts as saved, so a `Leaving` lets this form go, and only this one.
        model: now.leaving === undefined
          ? model
          : { ...model, baseline: draft, at: { ...at, posting: at["posting"] ?? { "": baseline } } },
        run: [...run, Post.make()],
        submitted
      }
    }
  }) as never
