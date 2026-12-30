import type { View } from "effect/ui"
import { newRow } from "../../core/plain.ts"
import { child, contains, get, remove, segments, set } from "../../core/path.ts"
import { asks, slot } from "../../form/form.ts"
import type { Any, Plain, State, Step } from "./core.ts"

/** The keys of the rows, by the path of their list. A key is never used twice in a list. */
interface Keys {
  readonly [path: string]: { readonly next: number; readonly keys: ReadonlyArray<number> }
}

const kept = slot<Keys>("rows")

const listIn = (draft: Plain["state"]["draft"], path: string): ReadonlyArray<Plain["state"]["draft"]> => {
  const found = get(draft, path)
  return Array.isArray(found) ? found : []
}

const keysOf = (state: State, path: string): Keys[string] => {
  const count = listIn(state.session.state.draft, path).length
  const known = kept.of(state)?.[path] ?? { next: 0, keys: [] }
  const added = Math.max(0, count - known.keys.length)
  return {
    next: known.next + added,
    keys: [...known.keys.slice(0, count), ...Array.from({ length: added }, (_, index) => known.next + index)]
  }
}

/** The path that `path` has once the row `gone` of `list` is out, or none when it was in that row. */
const moved = (list: string, gone: number, path: string): ReadonlyArray<string> => {
  if (path === list || !contains(list, path)) return [path]
  const [index = "", ...rest] = segments(path).slice(segments(list).length)
  if (Number(index) === gone) return []
  return [[list, Number(index) > gone ? String(Number(index) - 1) : index, ...rest].join(".")]
}

const withKeys = (state: State, path: string, keys: Keys[string], others = kept.of(state) ?? {}): State =>
  kept.put(state, { ...others, [path]: keys })

const edited = (
  state: State,
  path: string,
  draft: Plain["state"]["draft"],
  follow: (path: string) => ReadonlyArray<string>
) => {
  const { session } = state
  const before = session.state.edited.flatMap(follow)
  return {
    ...state,
    session: {
      shown: session.shown.flatMap(follow).filter((one) => one !== path),
      state: { ...session.state, draft, edited: before.includes(path) ? before : [...before, path] }
    }
  }
}

const added = (form: Any): Step<string> => (state, path) => {
  const { draft } = state.session.state
  const { keys, next } = keysOf(state, path)
  const at = child(path, String(keys.length))
  return {
    model: withKeys(edited(state, path, set(draft, at, newRow(form.tools.ast, draft, at)), (one) => [one]), path, {
      next: next + 1,
      keys: [...keys, next]
    })
  }
}

const removed: Step<{ readonly path: string; readonly index: number }> = (state, { index, path }) => {
  const { keys, next } = keysOf(state, path)
  const follow = (one: string) => moved(path, index, one)
  // The lists inside the rows move with them.
  const others = Object.fromEntries(
    Object.entries(kept.of(state) ?? {}).flatMap(([list, held]) => follow(list).map((to) => [to, held] as const))
  )
  const draft = remove(state.session.state.draft, child(path, String(index)))
  return {
    model: withKeys(edited(state, path, draft, follow), path, {
      next,
      keys: keys.filter((_, row) => row !== index)
    }, others)
  }
}

export interface RowParts<Path extends string> {
  /** Stays the same when other rows are removed: give it to the row's element. */
  readonly key: string
  readonly index: number
  readonly path: Path
  /** The button that removes the row. */
  readonly remove: View.Part<"button", []>
}

/** The rows of a list, with buttons to add and remove them: `rows(form, "people")`. */
export const rows = <const P extends string>(form: Any, path: P) => ({
  rows: keysOf(form.state, path).keys.map((key, index): RowParts<`${P}.${number}`> => ({
    key: String(key),
    index,
    path: `${path}.${index}`,
    remove: form.own.part("button", (b) => b.attr("type", "button").on("click", asks(removed, { path, index })))
  })),
  add: form.own.part("button", (b) => b.attr("type", "button").on("click", asks(added(form), path)))
})
