import { dual } from "effect/Function";
import { resolveTrans } from "../core/trans.js";
import { make } from "./dictionary.js";
import { fromSpec } from "./form.js";
import { issueOf } from "../core/form/issue.js";
/**
 * What a form of texts says in English. Every other input brings its own.
 *
 * @category languages
 */
export const english = /* @__PURE__ */ /* @__PURE__ */ (() => make({
    "validation.empty": "Enter a value",
    // An input that offers something else than text says what.
    "validation.not_a_valid": ({ type }) => type === undefined ? "Enter a valid value" : undefined,
    "validation.string.minLength": ({ minLength }) => `Enter at least ${minLength} characters`,
    "validation.string.maxLength": ({ maxLength }) => `Enter ${maxLength} characters or fewer`
}))();
export const telling = (form, trans) => {
    const texts = (key, params, words) => trans(key, params) ?? (words && resolveTrans(words.texts)(key, params));
    return {
        ...form,
        say: (found, { draft }, { ast }, words) => {
            const said = issueOf(found, ast, draft, words?.read);
            const text = said.key === undefined ? undefined : texts(said.key, said.params, words);
            return text ?? ("message" in said ? said.message : said.key);
        },
        texts
    };
};
/** Gives a form its texts. A page draws only a form that has them. */
export const withMessages = /* @__PURE__ */ (() => dual(2, ({ form }, messages) => fromSpec(messages.live?.tell(form, messages) ?? telling(form, messages["~OmegaForm/Messages"]))))();
