import { Predicate, Result, type SchemaAST as AST } from "effect"
import { dual } from "effect/Function"
import { type BlankRows, type Fill, type Filled, keepOnly, onPage, withoutBlank } from "../core/form/blank.ts"
import { fromSpec, type Spec } from "./form.ts"
import { FocusSubmit } from "./save.ts"

interface Listed {
  readonly form: Spec
}

const leavingOut = (form: Spec, lists: BlankRows): Spec => {
  const withAst = (ast: AST.AST, inner: Spec["check"]) => {
    // Every part of a page that shows what is wrong asks about the same draft.
    let last: readonly [draft: unknown, filled: Filled] | undefined
    const filled: Fill = (draft) => {
      if (last === undefined || last[0] !== draft) last = [draft, withoutBlank(ast, draft, lists)]
      return last[1]
    }
    const check: Spec["check"] = (draft, isTaken) => {
      const left = filled(draft)
      return Result.mapError(inner(left.draft, isTaken), (all) => all.map((found) => onPage(left, found)))
    }
    const reset = () => {
      last = undefined
    }
    return { check, filled, reset }
  }
  const own = withAst(form.ast, form.check)
  return {
    ...form,
    check: own.check,
    filled: own.filled,
    recheck: (inner, ast) => {
      const before = form.recheck?.(inner, ast)
      return withAst(ast, before?.check ?? inner)
    },
    submit: (model, value, now, props) => {
      if (model.busy) return { model }
      // A default may have changed since this draft was looked at, even by another form.
      own.reset()
      const filled = now.filled ?? own.filled
      // Only a valid form loses its blank rows on the page: the errors of a save name the rows it got.
      const left = Result.isSuccess(now.check(model.draft)) ? keepOnly(model, filled(model.draft)) : model
      const next = form.submit(left, value, now, props)
      // Enter in a row left out takes the focus away with it.
      return left === model ? next : { ...next, run: [...next.run ?? [], FocusSubmit.make()] }
    }
  }
}

/** Leaves out the rows nobody filled in: those of every list, or of the ones you name, such as `people.phones`. */
export const withoutUnfilledRows: {
  (lists?: BlankRows): <F extends Listed>(form: F) => F
  <F extends Listed>(form: F, lists?: BlankRows): F
} = dual(
  (args) => Predicate.hasProperty(args[0], "form"),
  // SAFETY: the form takes and gives the same values.
  ({ form }: Listed, lists: BlankRows = "all") => fromSpec(leavingOut(form, lists)) as never
)
