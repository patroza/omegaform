import { type Trans } from "../core/trans.ts";
import { type Messages } from "./dictionary.ts";
import { type Spec, type Told } from "./form.ts";
import type { Needing } from "./types.ts";
/**
 * What a form of texts says in English. Every other input brings its own.
 *
 * @category languages
 */
export declare const english: Messages;
export declare const telling: (form: Spec, trans: Trans) => Spec;
/** Gives a form its texts. A page draws only a form that has them. */
export declare const withMessages: {
    <R = never>(messages: Messages<R>): <F extends {
        readonly form: Spec;
    }>(form: F) => Needing<Told<F>, R>;
    <F extends {
        readonly form: Spec;
    }, R = never>(form: F, messages: Messages<R>): Needing<Told<F>, R>;
};
