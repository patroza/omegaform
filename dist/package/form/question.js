import { Equal, Schema } from "effect";
import { ask, fromSpec } from "./form.js";
import { restart } from "./reset.js";
/** A form with nothing to lose, such as a search, takes `askBeforeLeaving: false`. */
const asks = ({ askBeforeLeaving = true }) => askBeforeLeaving;
const discard = (model, _, form, props = {}) => asks(props) ? restart(model, undefined, form) : { model };
/** For a form inside a `Leaving`: it asks before people lose what they changed. */
export const withQuestion = ({ form }) => 
// SAFETY: the form only takes one more prop, which its types have.
fromSpec({
    ...form,
    props: { ...form.props, askBeforeLeaving: Schema.optional(Schema.Boolean) },
    leaving: {
        report: ({ at, baseline, busy, draft }, props, id) => ({
            form: id("form"),
            dirty: asks(props) && !Equal.equals(draft, baseline),
            saving: asks(props) && busy === true,
            // A save that was refused leaves this, also without a reason.
            refused: asks(props) && at["refused"] !== undefined
        }),
        onChange: () => ask(discard, undefined)
    }
});
