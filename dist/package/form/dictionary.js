import { dual } from "effect/Function";
import * as Pipeable from "effect/Pipeable";
import { mergeTrans, resolveTrans } from "../core/trans.js";
const from = (trans) => ({ "~OmegaForm/Messages": trans, ...Pipeable.Prototype });
export const fromLive = (trans, live) => ({ ...from(trans), live });
/**
 * Messages from a dictionary, or from a function of an i18n library, which returns `undefined` for a key it lacks.
 *
 * @category constructors
 */
/* @__NO_SIDE_EFFECTS__ */
export function make(texts) {
    return from(resolveTrans(texts));
}
const at = (self, now) => self.live?.at(now) ?? self["~OmegaForm/Messages"];
/**
 * `self`, and `that` for the keys it lacks.
 *
 * @category combinators
 */
/* @__NO_SIDE_EFFECTS__ */
export const orElse = /* @__PURE__ */ (() => dual(2, (self, that) => {
    const live = self.live ?? that.live;
    return fromLive(mergeTrans(self["~OmegaForm/Messages"], that["~OmegaForm/Messages"]), live && {
        tell: live.tell,
        props: { ...that.live?.props, ...self.live?.props },
        reads: { ...that.live?.reads, ...self.live?.reads },
        at: (now) => mergeTrans(at(self, now), at(that, now))
    });
}))();
const general = "general.fields.";
const labelledIn = (name, trans) => (key, params) => {
    const own = key.startsWith(general) ? trans(`${name}.fields.${key.slice(general.length)}`) : undefined;
    return own ?? trans(key, params);
};
/**
 * Looks for the labels of a form under a name of its own first: with `"signup"`, the label of `email` is
 * `signup.fields.email`, and `general.fields.email` when that isn't there.
 *
 * **Example** (One dictionary for many forms)
 *
 * ```ts
 * const SignupForm = Form.make("SignupForm", Signup).pipe(
 *   Form.withMessages(Messages.nested(italian, "signup"))
 * )
 * ```
 *
 * @category combinators
 */
/* @__NO_SIDE_EFFECTS__ */
export const nested = /* @__PURE__ */ (() => dual(2, ({ live, "~OmegaForm/Messages": trans }, name) => fromLive(labelledIn(name, trans), live && { ...live, at: (now) => labelledIn(name, live.at(now)) })))();
/**
 * What to say about an issue. A key without a text stays visible as the key.
 *
 * @category formatting
 */
export const format = /* @__PURE__ */ (() => dual(2, (self, issue) => {
    const { "~OmegaForm/Messages": trans } = self;
    const text = issue.key === undefined ? undefined : trans(issue.key, issue.params);
    return text ?? ("message" in issue ? issue.message : issue.key);
}))();
