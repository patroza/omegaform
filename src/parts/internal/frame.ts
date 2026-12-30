import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import type { Field } from "./field.ts"
import type { Any } from "./core.ts"

export interface Around {
  readonly label: string
  /** What people need to know before they fill in the field. */
  readonly description?: string | undefined
  /** Advice they can ignore. */
  readonly tip?: string | undefined
}

/** The label, the hint, the error and the tip around a control. */
export const frame = <M>(
  h: Pick<Html.H<M>, "div" | "label" | "p">,
  { messages }: Pick<Any, "messages">,
  { id, issues: [issue], path }: Pick<Field<unknown>, "id" | "issues" | "path">,
  { description, label, tip }: Around,
  control: (describedBy: string | undefined) => View.Content<M>
): View.Content<M> => {
  const said = [["hint", description], ["error", issue && messages(issue)], ["tip", tip]] as const
  const ids = said.flatMap(([part, text]) => text === undefined ? [] : [`${id}-${part}`])
  const [before, error, after] = said.map(([part, text]) =>
    text === undefined ? null : h.p.key(part).attrs({ id: `${id}-${part}`, "data-omega-form": part }).children(text)
  )
  return h.div.key(path).attr("data-omega-form", "field").children(
    h.label.attrs({ for: id, "data-omega-form": "label" }).children(label),
    before,
    h.div.key("control").children(control(ids.join(" ") || undefined)),
    error,
    after
  )
}
