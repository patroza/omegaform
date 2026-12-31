import { Effect, Option, Schema } from "effect";
import { Command, Component, Renderer, View } from "effect/ui";
import { keysOf, removedIn } from "../core/form/rows.js";
import { child, parentOf, segments } from "../core/path.js";
import { marked } from "./classes.js";
import { ask, pathIn, Root } from "./form.js";
import { partsAt } from "./parts-at.js";
import { addRow, removeRow } from "../core/form/row-edits.js";
import { rowsWords } from "../core/form/rows-words.js";
const controls = /* @__PURE__ */ (() => ["input:not([type='hidden'])", "select", "textarea", "button", "[tabindex]"]
    .map((control) => `${control}:not(:disabled, [tabindex='-1'], [data-omega-form$='-remove'])`)
    .join())();
/** Taking out a row takes its button too, and the focus with it. */
export const FocusRow = /* @__PURE__ */ (() => Command.make("OmegaForm.focusRow", { args: { path: Schema.String, mark: Schema.String, inside: Schema.Boolean } }, ({ inside, mark, path }) => Renderer.Refs.use((refs) => refs.lookup(Root)).pipe(Effect.map(Option.map((form) => {
    // The method comes from the prototype: a control called `querySelector` would shadow it on the form.
    const drawn = "ownerDocument" in form
        ? Element.prototype.querySelector.call(form, `[data-omega-form="${mark}"][data-path="${CSS.escape(path)}"]`)
        : null;
    // SAFETY: the marks are on HTML elements only, and so are the controls.
    const target = ((inside ? drawn?.querySelector(controls) : undefined) ?? drawn);
    target?.focus();
})), Effect.as(Component.noop))))();
const add = (model, given, form) => {
    const list = pathIn(model, given);
    if (list === undefined)
        return { model };
    const row = child(list, String(keysOf(model, list).keys.length));
    return { model: addRow(form, model, list), run: [FocusRow.make({ path: row, mark: "row", inside: true })] };
};
/** The number of the row tells two in a row apart. */
const announced = (model, { left, row }) => {
    const { draft, shown } = model;
    const removed = { draft, shown, count: (removedIn(model)?.count ?? 0) + 1, left, row };
    return { ...model, at: { ...model.at, removed: { "": removed } } };
};
const takeOut = (model, given, form) => {
    const path = pathIn(model, given);
    // The second of two quick clicks.
    if (path === undefined)
        return { model };
    const [list, index] = [parentOf(path), Number(segments(path).at(-1))];
    const left = keysOf(model, list).keys.length - 1;
    return {
        model: announced(removeRow(form, model, list, index), { row: index + 1, left }),
        // The row that takes its place, or the one before, or the button that adds one.
        run: [left === 0
                ? FocusRow.make({ path: list, mark: "row-add", inside: false })
                : FocusRow.make({ path: child(list, String(Math.min(index, left - 1))), mark: "row", inside: false })]
    };
};
export const dressOf = ({ form }) => form.dress ?? ((part) => part);
export const buttonsFor = (inside) => (mark, message, attrs) => dressOf(inside)(inside.page.part("button", (b) => b.attrs({ "data-omega-form": mark, type: "button", ...attrs })
    .disabled(inside.model.busy !== false)
    // Leaving a field may draw its error, and move the button away before the click ends.
    .on("mousedown", () => undefined, { preventDefault: "always" })
    .on("click", message)), mark);
export const partsOf = (inside, given) => {
    const { form, found, model, page } = inside;
    const list = pathIn(model, given);
    const id = (name, key) => page.id(name, key);
    const issue = found.find(({ path }) => path === list);
    const errorId = id("row-error", given);
    const [button, dress] = [buttonsFor(inside), dressOf(inside)];
    const error = page.part((b) => b.attrs({ ...marked(form.classes ?? {}, "error"), id: errorId })
        .children(issue === undefined ? "" : form.say?.(issue, model, form, rowsWords) ?? ""));
    return {
        rows: (list === undefined ? [] : keysOf(model, list).keys).map((key, index) => {
            const at = child(list ?? given, String(index));
            // It leads to the row wherever that moves.
            const path = child(given, `#${key}`);
            const [titleId, removeId] = [id("row-title", path), id("row-remove", path)];
            const root = dress(page.part((b) => b.attrs({
                "data-omega-form": "row",
                role: "group",
                "aria-labelledby": titleId,
                tabindex: "-1",
                "data-path": at
            })), "row");
            return {
                key: String(key),
                index,
                path,
                // Two lists can be in one element.
                root: withKey(root, path),
                title: dress(page.part((b) => b.attrs({ "data-omega-form": "row-title", id: titleId })), "row-title"),
                // Its own text, then the title of the row.
                remove: button("row-remove", ask(takeOut, path), { id: removeId, "aria-labelledby": `${removeId} ${titleId}` })
            };
        }),
        error: View.wrapPart(error, (element) => issue === undefined ? null : error(element)),
        add: button("row-add", ask(add, given), {
            id: form.summary && `${form.summary.id}-${list}`,
            "data-path": list,
            "data-invalid": issue === undefined ? undefined : "",
            "aria-describedby": issue === undefined ? undefined : errorId
        })
    };
};
const withKey = (part, key) => View.wrapPart(part, (element) => {
    const built = part(element);
    // SAFETY: a part returns the builder it was given, and its `key` returns the same builder.
    return (View.isElementBuilder(built) ? built.key(key) : built);
});
/**
 * The rows of a list, its error, and the button that adds one.
 *
 * **Example** (People with a name)
 *
 * ```ts
 * const people = Rows.make(form, "people")
 *
 * people.rows.map((person) =>
 *   person.root(h.fieldset).children(
 *     person.title(h.legend).children(`Person ${person.index + 1}`),
 *     Input.text(form, `${person.path}.name`),
 *     person.remove(h.button).children("Remove")
 *   )
 * ),
 * people.error(h.p),
 * people.add(h.button).children("Add another person")
 * ```
 */
/* @__NO_SIDE_EFFECTS__ */
export const make = (...args) => partsAt(partsOf, args);
