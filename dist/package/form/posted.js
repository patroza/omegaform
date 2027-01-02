import { Predicate, Result, Schema } from "effect";
import { View } from "effect/ui";
import { onPagePath } from "../core/form/blank.js";
import { againTexts } from "../core/form/all.js";
import { onTheList } from "../core/form/choices.js";
import { plain } from "../core/form/json.js";
import { metaOf } from "../core/form/meta.js";
import { isEdited } from "../core/form/model.js";
import { errorsOf, readPost } from "../core/form/posted.js";
import { segments } from "../core/path.js";
import { isLocked } from "./attrs.js";
import { fromSpec, stop } from "./form.js";
const leftIn = (model) => Object.entries(model.at["posted"] ?? {}).flatMap(([path, left]) => 
// SAFETY: only `begin` writes here.
isEdited(model, path) ? [] : [[path, left]]);
const saidOf = (issue) => issue.key === "validation.again" ? { key: issue.key, message: againTexts[issue.key] } : issue;
const same = (one, other) => JSON.stringify(one) === JSON.stringify(other);
const drawnAgain = (form, model, posted) => {
    const { baseline, draft, errors, from, kept, rejected = [] } = posted;
    const now = Result.match(errorsOf(form, draft), { onSuccess: () => [], onFailure: (all) => all });
    const instead = errors.filter((error) => !now.some((one) => same(one, error)));
    const refused = rejected.map((error) => ({
        ...error,
        path: kept === undefined ? error.path : onPagePath(kept, error.path)
    }));
    const leftAt = (at) => {
        const isHere = ({ path }) => path === at;
        return { instead: instead.filter(isHere), rejected: refused.filter(isHere) };
    };
    const paths = errors.map(({ path }) => path);
    // The page may draw a list as one field: what is wrong with an item is then wrong with the list.
    const onLists = onTheList(form.ast, () => Result.fail(paths.map((path) => ({ path, issues: [] }))), () => true);
    const lists = Result.match(onLists(draft), {
        onSuccess: () => [],
        onFailure: (all) => all.map(({ path }) => path)
    });
    return {
        ...model,
        draft,
        baseline,
        submitted: true,
        checked: true,
        shown: [...new Set([...paths, ...lists])],
        at: {
            ...model.at,
            ...(from !== undefined && { from: { "": from } }),
            posted: Object.fromEntries([...instead, ...refused].map(({ path }) => [path, leftAt(path)]))
        }
    };
};
/** What the browser's own post doesn't say, and `read` has to know. */
const marksOf = ({ attrs, kind, path, value }, marked) => {
    const [declared] = kind?.steps ?? [];
    const isOpen = !isLocked(attrs);
    return [
        // An unticked box sends nothing, as one that isn't on the page.
        ...(isOpen && declared !== undefined && metaOf(declared)?.type === "boolean" ? [["box", ""]] : []),
        // `9pm` is a time here, and any text elsewhere.
        ...(isOpen && marked === "time" ? [["time", ""]] : []),
        // The fields sent are those of the branch on the page, also when people chose another one.
        ...(isOpen && segments(path).at(-1) === "_tag"
            ? [["drawn", Predicate.isString(value) || Predicate.isNumber(value) || Predicate.isBoolean(value) ? `${value}` : ""]]
            : []),
        // The schema may say it is plain text. Also when it is disabled: its initial value doesn't go back either.
        ...(marked === "secret" || attrs["type"]?.toLowerCase() === "password" ? [["secret", ""]] : [])
    ];
};
const draw = ({ draw: before }) => (kit, h, field) => {
    let isWrapped = false;
    const wrapped = {
        ...field,
        wrap: (...args) => {
            isWrapped = true;
            return field.wrap(...args);
        }
    };
    const drawn = before?.(kit, h, wrapped) ?? kit.draw(h, wrapped);
    const hidden = marksOf(field, kit.mark).map(([name, value]) => h.input.key(`mark-${name}`).attrs({ type: "hidden", name: `${field.path}.${name}`, value }));
    if (hidden.length === 0)
        return drawn;
    if (View.isElementBuilder(drawn))
        return View.withContent(drawn, hidden);
    // An element around it would come between the page's layout and what a renderer draws by itself.
    return isWrapped ? h.div.children(drawn, hidden) : drawn;
};
/** For a form that works before the page's code has loaded, or without it. `Posted.read` reads what it sends. */
export const withPosts = ({ form }) => 
// SAFETY: the form takes and gives the same values.
fromSpec({
    ...form,
    takesPosts: true,
    props: { ...form.props, from: Schema.optional(Schema.declare((_) => true)) },
    state: form.state ?? plain(),
    begin: (props, now) => {
        // SAFETY: the schema of `from` is above.
        const { from } = props;
        const model = form.begin(props, now);
        return from === undefined ? model : drawnAgain(form, model, from);
    },
    draw: draw(form),
    found: (model, now) => {
        const left = leftIn(model);
        const isInstead = ({ path }) => left.some(([at, { instead }]) => at === path && instead.length > 0);
        return [
            ...form.found(model, now).filter((found) => !isInstead(found)),
            ...left.flatMap(([path, { instead, rejected }]) => [...instead, ...rejected].map((said) => ({ path, issues: [], said: saidOf(said) })))
        ];
    },
    lacks: (model) => form.lacks?.(model) === true || leftIn(model).some(([, { instead }]) => instead.length > 0),
    // From here on the page itself says what is wrong. Server rejections stay until edited or a valid submit runs.
    submit: (model, value, now, props) => {
        if (model.busy)
            return { model };
        const { posted: _, ...at } = model.at;
        const posted = Object.fromEntries(leftIn(model).flatMap(([path, { rejected }]) => rejected.length > 0 ? [[path, { instead: [], rejected }]] : []));
        const before = Object.keys(posted).length > 0 ? { ...at, posted } : at;
        const next = form.submit({ ...model, at: before }, value, now, props);
        if (next.submitted === undefined && !next.model.busy)
            return next;
        const { posted: __, ...after } = next.model.at;
        return { ...next, model: { ...next.model, at: after } };
    }
});
/**
 * Reads what the browser posts when it submits a form by itself, before the page's code has loaded or without
 * JavaScript. It checks the values as a submit on the page does.
 *
 * `state` draws the form again, with what people typed and the errors: pass it to the form as `from`. In it these are
 * empty: a file, a `Schema.Redacted`, a `Schema.RedactedFromValue`, and what people typed in a password input.
 *
 * Anyone can post any field of the schema, also one the page doesn't draw. Names outside the schema are ignored.
 *
 * @example
 * ```ts
 * const posted = Posted.read(ContactForm, await request.formData())
 * if (posted.ok) {
 *   // Save `posted.value`, then redirect with a 303.
 * } else {
 *   // Draw the page again, with `props: { from: posted.state }` on `ContactForm`.
 * }
 * ```
 */
export const read = (form, data, options) => {
    const { form: spec } = form;
    if (spec.takesPosts !== true)
        stop(spec, "it needs Form.withPosts");
    // SAFETY: the form checks with its schema.
    return readPost(spec, data, options?.initial);
};
