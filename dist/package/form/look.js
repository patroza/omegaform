import { dual } from "effect/Function";
import { replaceable } from "./classes.js";
import { fromSpec } from "./form.js";
import { wrap } from "./input.js";
/** Gives the parts of a form their classes. A second time, its classes go over the ones before, key by key. */
export const withClasses = /* @__PURE__ */ (() => dual(2, ({ form }, given) => {
    const classes = { ...form.classes, ...given };
    return fromSpec({ ...form, classes, dress: (part, mark) => replaceable(part, classes[mark]) });
}))();
const wrapWith = (wrapper) => (h, { form, id, label, required, says }, control, labelBeside) => {
    const drawn = wrapper(
    // SAFETY: a wrapper only puts the control somewhere, and sends nothing by itself.
    h, {
        id,
        labelId: `${id}-label`,
        label,
        labelBeside,
        optional: required || labelBeside ? undefined : form.texts?.("form.optional") ?? "optional",
        hint: says.hint,
        hintId: `${id}-hint`,
        tip: says.tip,
        tipId: `${id}-tip`,
        error: says.error || undefined,
        errorId: `${id}-error`
    }, 
    // Without a key, a hint that takes the place of the error draws the control again, without the focus.
    // SAFETY: as above.
    (labelBeside ? control : h.div.key("control").children(control)));
    // SAFETY: as above.
    return drawn;
};
/**
 * Gives the controls ids of your own, for a link, a test or a script that looks for them. The label, hint and error of
 * a control get the same id with `-label`, `-hint` and `-error`. Two forms on a page need different ids.
 *
 * **Example** (Ids that stay the same)
 *
 * ```ts
 * const ContactForm = Form.make("ContactForm", Contact).pipe(
 *   Form.withMessages(Messages.english),
 *   Form.withIds((path) => `contact-${path}`)
 * )
 * ```
 */
export const withIds = /* @__PURE__ */ (() => dual(2, ({ form }, idOf) => {
    const before = form.draw ?? drawnBy;
    // Again only with the ids: what was put around it stays.
    const draw = form.idOf === undefined
        ? (kit, h, field) => before(kit, h, identified(kit, h, field, field.form.idOf?.(field.path) ?? field.id))
        : before;
    return fromSpec({ ...form, idOf, draw });
}))();
const drawnBy = (kit, h, field) => kit.draw(h, field);
const identified = (kit, h, field, id) => {
    const { form } = field;
    const described = field.attrs["aria-describedby"]?.split(" ")
        .map((one) => one.startsWith(`${field.id}-`) ? id + one.slice(field.id.length) : one).join(" ");
    const attrs = { ...field.attrs, id, "aria-describedby": described };
    const next = {
        ...field,
        id,
        attrs,
        control: (builder) => builder.attrs(attrs),
        wrap: (control, { labelBeside = false } = {}) => (form.wrap ?? kit.wrap ?? wrap)(h, next, control, labelBeside)
    };
    return next;
};
/** Draws the label, hint, error and tip around each control in your own way. */
export const withWrapper = /* @__PURE__ */ (() => dual(2, ({ form }, wrapper) => fromSpec({ ...form, wrap: wrapWith(wrapper) })))();
