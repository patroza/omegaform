import { choiceWords } from "../core/form/choice-words.ts"
import { emptied } from "../core/form/draft.ts"
import { isRequired, kindAt, placesAt, tagsOf } from "../core/form/read.ts"
import { child, parentOf, segments } from "../core/path.ts"
import { radioInput } from "../ui/inputs/radio.ts"
import type * as Public from "./input-types.ts"
import { choosing, type Offered, offered } from "./choice.ts"
import { ask, leave, type Model, type Spec, within } from "./form.ts"
import { callWith, type Draw, type Field, type Kit } from "./input.ts"
import { toBranch, unions } from "./unions.ts"

/** An edit of the choice is one of the whole union. */
const leaveBranch = /* @__PURE__ */ within<{ readonly path: string }>((model, { path }, form) => {
  const { edited } = model
  if (!edited.includes(parentOf(path))) return { model }
  return { model: { ...leave({ ...model, edited: [path] }, { path }, form).model, edited } }
})

export const isBranch = (path: string) => segments(path).at(-1) === "_tag"

/** The schema at `_tag` has only the branch it is on, so the ones to choose from come from around it. */
export const branchesOr = (form: Spec, model: Model, path: string): Offered => {
  if (!isBranch(path)) return offered(form, model, path)
  const { ast } = form
  const tags = kindAt(ast, parentOf(path), model.draft)?.structs.flatMap(tagsOf)
  return [emptied(ast, model.draft, path, false)[0], ...new Set(tags)]
}

/** A union needs a choice, or can do without: its `_tag` says nothing about that. */
export const isNeeded = ({ ast }: Spec, { draft }: Model, path: string): boolean | undefined => {
  if (!isBranch(path)) return undefined
  const [union] = placesAt(ast, parentOf(path), draft)
  return union && isRequired(union)
}

/** Which fields are on the page depends on the branch, so its error shows at once. */
export const branching = ({ path, target }: Field): Partial<Pick<Field, "blur" | "change">> =>
  isBranch(path)
    ? { change: (value) => ask(toBranch, { path: target, value }), blur: () => ask(leaveBranch, { path: target }) }
    : {}

const draw = /* @__PURE__ */ choosing(radioInput)

const drawBranch: Draw = (h, field) => draw(h, { ...field, ...branching(field) })

const branchKit: Kit = {
  draw: drawBranch,
  words: choiceWords,
  brings: unions,
  more: branchesOr,
  required: isNeeded,
  at: (path) => child(path, "_tag")
}

/** The choice between the branches of a union, as radio buttons: `branch(form, "pet")`. */
/* @__NO_SIDE_EFFECTS__ */
export const branch: Public.BranchInput = (...args: ReadonlyArray<unknown>) => callWith(branchKit, args)
