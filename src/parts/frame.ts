import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import type { Field } from "./field.ts"
import type { Words } from "./words.ts"

export interface Around {
  readonly label: string
  /** What people need to know before they fill in the field. */
  readonly hint?: string | undefined
  /** Advice they can ignore. */
  readonly tip?: string | undefined
  /** Says the error: an issue has no words of its own. */
  readonly words: Words
}

export interface Described {
  /** For the control: it ties the hint, the error and the tip to it. */
  readonly "aria-describedby": string | undefined
}

/** The label, the hint, the error and the tip around a control. */
export const frame = <M, V>(
  h: Html.H<M>,
  { id, issues: [issue], path }: Field<V>,
  { hint, label, tip, words }: Around,
  control: (described: Described) => View.Content<M>
): View.Content<M> => {
  const said = [["hint", hint], ["error", issue && words(issue)], ["tip", tip]] as const
  const ids = said.flatMap(([part, text]) => text === undefined ? [] : [`${id}-${part}`])
  const [before, error, after] = said.map(([part, text]) =>
    text === undefined ? null : h.p.key(part).attrs({ id: `${id}-${part}`, "data-omega-form": part }).children(text)
  )
  return h.div.key(path).attr("data-omega-form", "field").children(
    h.label.attrs({ for: id, "data-omega-form": "label" }).children(label),
    before,
    h.div.key("control").children(control({ "aria-describedby": ids.join(" ") || undefined })),
    error,
    after
  )
}
