import { Predicate } from "effect"
import { View } from "effect/ui"
import { contains, get, type Path } from "../core/path.ts"
import type { Handle, Issue } from "./core.ts"

type Also = string | number | boolean | undefined

interface Drawn {
  readonly value: Issue["path"] | object | undefined
  readonly from: ReadonlyArray<Also>
  readonly node: View.Content<never>
}

/** What each form drew last, by path. The start of a form is its own object, and goes with it. */
const drawn = new WeakMap<object, Map<string, Drawn>>()

const textOf = ({ issue, path }: Issue): string => `${path} ${"_tag" in issue ? String(issue) : issue.message}`

/**
 * Draws a field again only when its value or an error in it changes, or something in `also`:
 * `kept(form, "name", () => frame(...), language)`. For a long form: a short one is quick without it. `draw` may use
 * nothing else that changes, or the page keeps showing the old one.
 */
export const kept = <T, E, Has extends string, M, R>(
  form: Handle<T, E, Has>,
  path: Path<E>,
  draw: () => View.Content<M, R>,
  ...also: ReadonlyArray<Also>
): View.Content<M, R> => {
  const { baseline, draft } = form.state.session.state
  if (!Predicate.isObjectOrArray(baseline)) return draw()
  const nodes = drawn.get(baseline) ?? new Map<string, Drawn>()
  drawn.set(baseline, nodes)
  const before = nodes.get(path)
  // SAFETY: only compared with itself.
  const value: Drawn["value"] = get(draft, path) as never
  const from = [...also, ...form.issues.filter((one) => contains(path, one.path)).map(textOf)]
  const isSame = before !== undefined && before.value === value && before.from.length === from.length
    && from.every((one, index) => one === before.from[index])
  // SAFETY: the same call of `kept` in the same form drew it, so it has the same messages.
  if (isSame) return before.node as never
  const node = View.toNode(draw())
  // SAFETY: see above: only this call takes it out again.
  nodes.set(path, { value, from, node: node as never })
  return node
}
