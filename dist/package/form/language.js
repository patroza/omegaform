import { Equal, Schema } from "effect";
import { resolveTrans } from "../core/trans.js";
import { fromLive, make } from "./dictionary.js";
import { telling } from "./messages.js";
const none = {};
const tell = (form, { live, "~OmegaForm/Messages": trans }) => {
    const base = telling(form, trans);
    if (live === undefined)
        return base;
    const names = Object.keys(live.reads);
    // The same texts give the same form, or every field would be drawn again.
    const known = new WeakMap();
    return {
        ...base,
        props: { ...form.props, ...live.props },
        reads: { ...form.reads, ...live.reads },
        live: (now, props, given) => {
            // Later texts took their place.
            if (now.say !== base.say)
                return now;
            const { trans } = props;
            const reads = Object.fromEntries(Object.entries(given).filter(([name]) => names.includes(name)));
            const before = known.get(trans ?? none);
            if (before?.now === now && Equal.equals(before.shared, reads))
                return before.form;
            const next = telling(now, live.at({ trans, reads }));
            known.set(trans ?? none, { shared: reads, now, form: next });
            return next;
        }
    };
};
const nothing = /* @__PURE__ */ (() => make(none))();
/** Goes over the texts it is put on: the `trans` in the props of a form. */
export const fromProps = /* @__PURE__ */ /* @__PURE__ */ (() => fromLive(nothing["~OmegaForm/Messages"], {
    tell,
    props: { trans: Schema.optional(Schema.declare((_) => true)) },
    reads: {},
    at: ({ trans = none }) => resolveTrans(trans)
}))();
let made = 0;
/**
 * Messages from what a provider of the app shares, such as the language people chose. When it changes, so do the labels
 * and the errors on the page, and what people typed stays. The form then has to be under that provider.
 *
 * **Example** (The language of the app)
 *
 * ```ts
 * const messages = Messages.fromShared(Language, ({ code }) => code === "it" ? italian : undefined).pipe(
 *   Messages.orElse(Messages.english)
 * )
 * ```
 *
 * @category constructors
 */
/* @__NO_SIDE_EFFECTS__ */
export const fromShared = (provider, messages) => {
    // A form may read more than one provider.
    const name = `texts${made++}`;
    return fromLive(nothing["~OmegaForm/Messages"], {
        tell,
        props: {},
        reads: { [name]: { provider } },
        at: ({ reads }) => {
            // SAFETY: the form reads the provider under this name.
            const { [name]: shared } = reads;
            return (shared === undefined ? nothing : messages(shared) ?? nothing)["~OmegaForm/Messages"];
        }
    });
};
