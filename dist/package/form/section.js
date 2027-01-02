import { Predicate } from "effect";
import { write } from "../core/form/draft.js";
import { moveKept } from "../core/form/rows.js";
import { contains, get } from "../core/path.js";
import { ask, changed, pathIn, within } from "./form.js";
import { partsAt } from "./parts-at.js";
import { buttonsFor, dressOf, FocusRow } from "./rows.js";
const addSection = /* @__PURE__ */ (() => within((model, { path }, form) => ({
    model: changed(form, model, write(form.ast, model.draft, path, {}, form.choose), path),
    run: [FocusRow.make({ path, mark: "section", inside: true })]
})))();
/** What the form kept about it goes too: when it comes back, nobody has written in it. */
const removeSection = /* @__PURE__ */ (() => within((model, { path }, form) => {
    const at = moveKept(model.at, (one) => one === "" || !contains(path, one) ? [one] : []);
    return {
        model: changed(form, { ...model, at }, write(form.ast, model.draft, path, undefined, form.choose), path),
        run: [FocusRow.make({ path, mark: "section-add", inside: false })]
    };
}))();
export const sectionOf = (inside, given) => {
    const { model, page } = inside;
    const [button, dress] = [buttonsFor(inside), dressOf(inside)];
    const path = pathIn(model, given);
    const [titleId, removeId] = [page.id("section-title", given), page.id("section-remove", given)];
    return {
        // An unfinished value may be there too, which is no struct.
        exists: path !== undefined && Predicate.isObject(get(model.draft, path)),
        add: button("section-add", ask(addSection, { path: given, byPage: true }), { "data-path": path }),
        root: dress(page.part((b) => b.attrs({ "data-omega-form": "section", tabindex: "-1", "data-path": path })), "section"),
        title: dress(page.part((b) => b.attrs({ "data-omega-form": "section-title", id: titleId })), "section-title"),
        // Its own text, then the title of the section.
        remove: button("section-remove", ask(removeSection, { path: given, byPage: true }), {
            id: removeId,
            "aria-labelledby": `${removeId} ${titleId}`
        })
    };
};
/**
 * The parts of a struct that can be missing, such as a second address: the button that adds it, or its container with
 * the button that takes it away.
 *
 * **Example** (An address people may add)
 *
 * ```ts
 * const address = Rows.optional(form, "address")
 *
 * address.exists
 *   ? address.root(h.fieldset).children(
 *     address.title(h.legend).children("Address"),
 *     Input.text(form, "address.city"),
 *     address.remove(h.button).children("Remove")
 *   )
 *   : address.add(h.button).children("Add an address")
 * ```
 */
/* @__NO_SIDE_EFFECTS__ */
export const optional = (...args) => partsAt(sectionOf, args);
