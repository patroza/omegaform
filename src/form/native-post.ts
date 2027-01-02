import { Effect, Option } from "effect"
import { Command, Component, Renderer } from "effect/ui"
import { fromSpec, Root, type Spec } from "./form.ts"

const post = (form: HTMLFormElement) => {
  // The form would check this submit again and keep it from the browser.
  const pass = (event: Event) => event.stopPropagation()
  form.ownerDocument.addEventListener("submit", pass, true)
  form.requestSubmit()
  form.ownerDocument.removeEventListener("submit", pass, true)
}

const Post = Command.make("OmegaForm.post", {}, () =>
  Effect.gen(function*() {
    // The browser ignores a submit while it still tells of another.
    yield* Effect.yieldNow
    const form = yield* Renderer.Refs.use((refs) => refs.lookup(Root))
    if (Option.isSome(form) && "ownerDocument" in form.value) post(form.value)
    return Component.noop
  }))

/**
 * Lets the browser post the form once it is right, as it does before the code of the page has loaded: to the `action`
 * of the form, and on to the page that answers. Only what has a `name` is sent, and not the button that was pressed.
 *
 * Inside a `Leaving`, give the form `askBeforeLeaving: false`: a post leaves the page too, and the browser would ask.
 */
export const withNativePost = <F extends { readonly form: Spec }>({ form }: F): F =>
  // SAFETY: the form takes and gives the same values.
  fromSpec({
    ...form,
    submit: (model, value, now, props) => {
      const next = form.submit(model, value, now, props)
      return next.submitted === undefined ? next : { ...next, run: [...next.run ?? [], Post.make()] }
    }
  }) as never
