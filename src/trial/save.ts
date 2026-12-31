/** Saving. The form is busy until the command answers, and what the server refuses shows on its field. */
import { Effect, Option } from "effect"
import { Command, Component, Renderer, type View } from "effect/ui"
import { Html } from "effect/ui/html"
import { FormFocusInvalid } from "effect/ui/kit"
import { contains } from "../core/path.ts"
import { ask, fromSpec, type Message, type Model, type Next, Root, type Spec, type Step } from "./form.ts"

interface Rejection {
  readonly path: string
  readonly message: string
}

interface Saving {
  readonly busy?: boolean
  readonly sent?: unknown
  readonly rejected?: ReadonlyArray<Rejection>
}

const savingOf = ({ more }: Model): Saving => more["saving"] ?? {}

const withSaving = (model: Model, saving: Saving): Model => ({ ...model, more: { ...model.more, saving } })

/** What the server refused, but not on a field that changed since. */
const refusals = (model: Model) =>
  (savingOf(model).rejected ?? []).filter(({ path }) =>
    !model.edited.some((changed) => contains(changed, path) || (path !== "" && contains(path, changed))))

const SubmitButton = Html.ref("OmegaForm.submit", "button")

/** Moves the focus when the page lost it, or when `isDue`. */
const moveFocus = (
  isDue: (form: HTMLFormElement, active: Element | null, button: HTMLButtonElement) => boolean,
  move: (button: HTMLButtonElement) => Effect.Effect<unknown, never, Renderer.Refs>
) =>
  Effect.gen(function*() {
    const refs = yield* Renderer.Refs
    const form = Option.getOrUndefined(yield* refs.lookup(Root))
    const button = Option.getOrUndefined(yield* refs.lookup(SubmitButton))
    if (form !== undefined && button !== undefined && "ownerDocument" in button) {
      const { activeElement, body } = button.ownerDocument
      const { activeElement: active } = button.getRootNode() as Document | ShadowRoot
      if (activeElement === null || activeElement === body || isDue(form, active, button)) yield* move(button)
    }
    return Component.noop
  })

const FocusSubmit = Command.make("OmegaForm.focusSubmit", {}, () =>
  moveFocus(
    (form, active) => active !== null && active.matches(":disabled") && Node.prototype.contains.call(form, active),
    (button) => Effect.sync(() => button.focus())
  ))

const FocusRefused = Command.make("OmegaForm.focusRefused", {}, () =>
  moveFocus((_, active, button) => active === button, () => FormFocusInvalid.make({ ref: Root }).effect))

const answered: Step<unknown> = (model, result) => {
  const { sent } = savingOf(model)
  return {
    model: withSaving(sent === undefined ? model : { ...model, baseline: sent }, {}),
    submitted: { value: result }
  }
}

const failed: Step<ReadonlyArray<Rejection>> = (model, errors) => ({
  model: withSaving(model, { rejected: savingOf(model).sent === undefined ? [] : errors }),
  run: [FocusRefused.make()]
})

type Save = (value: never) => Command.Unmatched<unknown, { readonly errors: ReadonlyArray<Rejection> }, never, "Effect">

/** Saves the values once they are right. */
export const withSave = <F extends { readonly form: Spec }>({ form }: F, save: Save): F => {
  const send = (model: Model, value: unknown): Next => ({
    model,
    run: [
      Command.match(save(value as never), {
        onSuccess: (result) => ask(answered, result),
        onFailure: ({ errors }) => ask(failed, errors)
      })
    ]
  })
  // SAFETY: only what a submit does changes.
  return fromSpec({
    ...form,
    submit: (model, _, spec) => {
      if (savingOf(model).busy === true) return { model }
      const { submitted, ...rest } = form.submit(model, undefined, spec)
      if (submitted === undefined) return rest
      return {
        model: withSaving(rest.model, { busy: true, sent: rest.model.draft }),
        run: [FocusSubmit.make().pipe(Command.map((): Message => ask(send, submitted.value)))]
      }
    },
    found: (model, spec) => [...form.found(model, spec), ...refusals(model).map((refused) => ({ ...refused, issues: [] }))]
  }) as never
}

/** The submit button. It keeps the focus while saving, so it is never `disabled`. */
export const submit = ({ model, part }: { readonly model: Model; readonly part: any }): View.Part<"button", []> => {
  const busy = savingOf(model).busy === true
  return part("button", (b: any) =>
    b.ref(SubmitButton).attrs({
      type: "submit",
      "aria-disabled": busy ? "true" : undefined,
      "data-loading": busy ? "" : undefined
    }))
}
