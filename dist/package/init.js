/** `OmegaForm`: every module at once, for an app whose forms may use all of it. */
import { Predicate, Schema } from "effect";
import { checkFor } from "./core/form/check.js";
import { readPost } from "./core/form/posted.js";
import { hiding, opened, unwrapped } from "./core/form/secrets.js";
import { mergeTrans, resolveTrans } from "./core/trans.js";
import { kitsFor } from "./form/any.js";
import { fieldsOf } from "./form/autogen.js";
import { withoutUnfilledRows } from "./form/blank.js";
import { days } from "./form/date.js";
import { everything } from "./form/english.js";
import { errors } from "./form/errors.js";
import * as Field from "./form/field.js";
import { withFollowInitial } from "./form/follow.js";
import * as Form from "./form/form.js";
import { callWith } from "./form/input.js";
import { make as messagesOf, nested, orElse } from "./form/dictionary.js";
import { fromProps, fromShared } from "./form/language.js";
import { withMessages } from "./form/messages.js";
import { isLocked } from "./form/lock.js";
import { withClasses, withWrapper } from "./form/look.js";
import { read as readPosted, withPosts } from "./form/posted.js";
import { leavingFirst } from "./form/press.js";
import { withQuestion } from "./form/question.js";
import { clear, reset } from "./form/reset.js";
import * as Rows from "./form/rows.js";
import { withSave } from "./form/save.js";
import { withSecrets } from "./form/secrets.js";
import { status } from "./form/status.js";
import { withUnions } from "./form/unions.js";
import { isValid } from "./form/valid.js";
import { writing } from "./form/write.js";
export { Rejected } from "./form/rejected.js";
export { Leaving } from "./form/leaving.js";
export { renderer } from "./ui/renderer.js";
const isFrom = (trans) => Predicate.isObject(trans) && "from" in trans && "texts" in trans && Predicate.isFunction(trans.texts);
/** The view gets what a page of the modules names by itself. */
const withParts = (form) => 
// SAFETY: only what the view gets changes, and the types of `make` have it.
Object.assign((h, drawing) => 
// SAFETY: the drawing is the page's, with a view that asks for no more.
form(h, {
    ...drawing,
    view: (inside) => drawing.view({
        // SAFETY: the parts are an object.
        ...inside,
        reset: reset(inside),
        clear: clear(inside),
        locked: isLocked(inside),
        // Asked only by a page that reads it: it checks the values.
        get isValid() {
            return isValid(inside);
        },
        field: Field.make(inside),
        // SAFETY: without a path it is the union at the root.
        tag: (path) => Field.tag(inside, path),
        array: Rows.make(inside)
    })
}), form);
const makeWith = ({ classes, errors: view, provided, registry, trans, wrapper }) => {
    const kits = kitsFor(registry);
    const fields = fieldsOf(kits(undefined));
    const fixed = messagesOf(trans ?? {});
    const own = provided === undefined ? fixed : orElse(fixed, provided.messages);
    const messages = orElse(fromProps, orElse(own, everything));
    const make = (name, schema, { answerWins, followInitial = false, i18nNamespace, omitUnfilledRows, save } = {}) => {
        // SAFETY: the types of `make` say what the form needs above it.
        let form = withMessages(Form.make(name, schema), i18nNamespace === undefined ? messages : nested(messages, i18nNamespace));
        form = withUnions(withQuestion(Form.fromSpec(days(withSecrets(form).form))));
        if (omitUnfilledRows !== undefined)
            form = withoutUnfilledRows(form, omitUnfilledRows);
        // SAFETY: the types of `make` say that it takes what the schema makes.
        form = save === undefined ? Form.fromSpec(leavingFirst(form.form)) : withSave(form, save);
        form = withPosts(form);
        if (followInitial !== false) {
            // SAFETY: the types of `make` say what it takes.
            form = withFollowInitial(form, followInitial === true ? undefined : followInitial, { answerWins });
        }
        form = withClasses(form, classes);
        if (wrapper !== undefined)
            form = withWrapper(form, wrapper);
        const warned = new Set();
        const kitOf = (kind) => {
            const kit = kits(kind);
            if (kit !== undefined)
                return kit;
            if (!warned.has(String(kind))) {
                warned.add(String(kind));
                console.warn(`OmegaForm ${name}: no renderer for the kind "${kind}", drawing a text input`);
            }
            return kits("unknown");
        };
        // SAFETY: the interfaces above have the types of this form.
        const typed = form;
        return {
            schema,
            Form: withParts(form),
            write: writing,
            Input: (_, path, { kind, ...options } = {}) => callWith(kitOf(kind), [form, path, options]),
            AutoGen: (_, options) => fields(typed, options),
            Errors: () => errors(typed, { view }),
            Status: () => status(typed)
        };
    };
    // SAFETY: the interfaces above say what the forms, inputs and parts of the modules take and give.
    return make;
};
const providedBy = ({ from, texts }, before, provided) => {
    // SAFETY: `init` checked that `texts` takes what `from` shares, and adds `from` to what a form requires.
    const own = fromShared(from, (shared) => {
        const given = texts(shared);
        return given && messagesOf(given);
    });
    const under = messagesOf(before ?? {});
    const fixed = provided === undefined ? under : orElse(under, provided.fixed);
    return { messages: orElse(own, fixed), fixed };
};
/** Fixed messages go over those of a provider. A provider goes over the fixed ones, and replaces the one before. */
const textsOver = ({ provided, trans: before }, trans) => isFrom(trans)
    ? { trans: undefined, provided: providedBy(trans, before, provided) }
    : { trans: mergeTrans(resolveTrans(trans), resolveTrans(before)), provided };
// Each option is read by name: a spread would lose the methods of a class instance.
const over = (setup, { classes, errors = setup.errors, inputs, trans, wrapper = setup.wrapper }) => ({
    ...textsOver(setup, trans),
    wrapper,
    errors,
    registry: { ...setup.registry, ...inputs },
    classes: { ...setup.classes, ...classes }
});
const baseWith = (setup) => ({
    make: makeWith(setup),
    extend: (options) => baseWith(over(setup, options))
});
const defaults = { registry: {}, classes: {}, wrapper: undefined, errors: undefined };
// Marked, so a bundler drops it from an app that only uses `init`.
export const make = /* @__PURE__ */ /* @__PURE__ */ (() => makeWith(defaults))();
export const init = (options = {}) => baseWith(over(defaults, options));
/**
 * What the browser posted, checked as `Posted.read` does. `state` draws the form again: pass it to `Form` as `from`.
 */
export const read = ({ Form: drawn, schema }, data, options) => {
    if (drawn !== undefined) {
        // SAFETY: `Form` is the one `make` made of the schema.
        return readPosted(drawn, data, options);
    }
    const ast = opened(schema.ast);
    // SAFETY: the schema checks the values it decodes.
    return readPost({
        ast,
        open: unwrapped,
        check: hiding(ast, checkFor(Schema.make(ast)))
    }, data, options?.initial);
};
