import { Result } from "effect"
import type { View } from "effect/ui"
import { contains } from "../../core/path.ts"
import { asks } from "../../form/form.ts"
import type { Any, Step, Tools } from "./core.ts"

const leftWith = ({ check }: Tools): Step<string> => (state, path) => {
  const { session } = state
  if (!session.state.edited.includes(path)) return { model: state }
  const issues = Result.match(check(session.state.draft), { onSuccess: () => [], onFailure: (all) => all })
  const found = issues.filter((one) => contains(path, one.path)).map((one) => one.path)
  return { model: { ...state, session: { ...session, shown: [...new Set([...session.shown, ...found])] } } }
}

/**
 * Shows the errors of a field also when people leave it: `checked(form, "email", email.control)(h.input)`. Use only
 * for a field that drives another part of the page. Other fields wait until submit.
 */
export const checked = <Tag extends string>(
  form: Any,
  path: string,
  control: View.Part<Tag, []>
): View.Part<Tag, []> => {
  // SAFETY: a control has a `blur`, whatever its element is.
  const input: View.Part<"input", []> = control as never
  // SAFETY: it is still the control of the same element.
  return form.own.part(input, (b) => b.on("blur", asks(leftWith(form.tools), path))) as never
}
