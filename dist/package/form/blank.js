import { Predicate, Result } from "effect";
import { dual } from "effect/Function";
import { keepOnly, onPage, withoutBlank } from "../core/form/blank.js";
import { fromSpec } from "./form.js";
import { FocusSubmit } from "./save.js";
const leavingOut = (form, lists) => {
    // Every part of a page that shows what is wrong asks about the same draft.
    let last;
    const filledFor = (ast) => (draft) => {
        if (last === undefined || last[0] !== draft)
            last = [draft, withoutBlank(ast, draft, lists)];
        return last[1];
    };
    const checkFor = (ast, inner) => (draft, isTaken) => {
        const left = filledFor(ast)(draft);
        return Result.mapError(inner(left.draft, isTaken), (all) => all.map((found) => onPage(left, found)));
    };
    const filled = filledFor(form.ast);
    return {
        ...form,
        check: checkFor(form.ast, form.check),
        filled,
        recheck: (inner, ast) => ({
            check: checkFor(ast, form.recheck?.(inner, ast).check ?? inner),
            filled: filledFor(ast)
        }),
        submit: (model, value, now, props) => {
            if (model.busy)
                return { model };
            // A default may have changed since this draft was looked at, even by another form.
            last = undefined;
            // Only a valid form loses its blank rows on the page: the errors of a save name the rows it got.
            const left = Result.isSuccess(now.check(model.draft))
                ? keepOnly(model, (now.filled ?? filled)(model.draft))
                : model;
            const next = form.submit(left, value, now, props);
            // Enter in a row left out takes the focus away with it.
            return left === model ? next : { ...next, run: [...next.run ?? [], FocusSubmit.make()] };
        }
    };
};
/** Leaves out the rows nobody filled in: those of every list, or of the ones you name, such as `people.phones`. */
export const withoutUnfilledRows = /* @__PURE__ */ (() => dual((args) => Predicate.hasProperty(args[0], "form"), 
// SAFETY: the form takes and gives the same values.
({ form }, lists = "all") => fromSpec(leavingOut(form, lists))))();
