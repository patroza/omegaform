import { Command, type View } from "effect/ui"
import { FormFocusInvalid } from "effect/ui/kit"
import { rejections } from "../../core/state.ts"
import { Root } from "../../form/form.ts"
import { afterSave, isSaving as isBusy, rejectedIn, type Rejection, savingWith, submitPart } from "../../form/saving.ts"
import type { Any, Plain, PlainProps, State } from "./core.ts"

// Unless people moved on while it saved.
const FocusRefused = Command.make("OmegaForm.focusRefused", {}, () =>
  afterSave(FormFocusInvalid.make({ ref: Root }).effect))

/**
 * Saves the form when it is right, and shows what the server refuses on its fields. `save` maps the decoded value to
 * the command that saves it. The form stays busy until the command finishes, so always finish it.
 */
export const saving = <T, A, R>(
  save: (value: T) => Command.Unmatched<A, { readonly errors: ReadonlyArray<Rejection> }, R, "Effect">
) =>
  savingWith<Plain, PlainProps, never, R>({
    save,
    saved: (session, { draft }) => ({ ...session, state: { ...session.state, baseline: draft } }),
    focusRefused: () => FocusRefused.make()
  })

export const refusals = (state: State) => rejections(state.session.state, rejectedIn(state))

export const isSaving = (form: Any<"Form.withSave">): boolean => isBusy(form.state)

/** The submit button: `submit(form)(h.button)`. It keeps the focus while saving, so never add `disabled`. */
export const submit = (form: Any<"Form.withSave">): View.Part<"button", []> => submitPart(form.own, isBusy(form.state))
