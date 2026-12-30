import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import type { Any } from "./core.ts"
import type { Words } from "./words.ts"

export interface ErrorList {
  readonly title: string
  /** What each field is called, by path. */
  readonly labels: Readonly<Record<string, string>>
  readonly words: Words
}

/**
 * Everything that is wrong, with a link to each field. Render it always, right before the buttons: screen readers
 * announce only what appears in an element already there.
 */
export const errors = <M>(
  h: Pick<Html.H<M>, "a" | "div" | "li" | "p" | "ul">,
  form: Any,
  { labels, title, words }: ErrorList
): View.Content<M> => {
  const container = h.div.key("errors").attrs({ role: "alert", tabindex: "-1", "data-omega-form": "summary" })
  if (form.issues.length === 0) return container
  return container.children(
    h.p.children(title),
    h.ul.children(form.issues.map((issue) => {
      const { path } = issue
      const text = words(issue)
      const item = h.li.key(`${path} ${text}`)
      if (path === "") return item.children(text)
      return item.children(h.a.attr("href", `#${form.idOf(path)}`).children(labels[path] ?? path), " ", text)
    }))
  )
}
