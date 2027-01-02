import type { Schema } from "effect";
import * as Pipeable from "effect/Pipeable";
import type { ValidationIssue } from "../core/issue.ts";
import { type Trans, type TransInput } from "../core/trans.ts";
import type { Spec } from "./form.ts";
/** What texts that change are read from. */
export interface Now {
    readonly trans: TransInput | undefined;
    readonly reads: {};
}
export interface Live {
    readonly props: Schema.Struct.Fields;
    readonly reads: {};
    readonly at: (now: Now) => Trans;
    /** Gives them to a form. It comes along, so that other texts don't load it. */
    readonly tell: (form: Spec, messages: Messages<unknown>) => Spec;
}
/**
 * Texts by key. One that isn't there is left to `orElse`. An `R` is what the page needs above the form to have them.
 */
export interface Messages<out R = never> extends Pipeable.Pipeable {
    readonly "~OmegaForm/Messages": Trans;
    readonly live?: Live | undefined;
    readonly "~R"?: (_: never) => R;
}
export declare const fromLive: (trans: Trans, live: Live | undefined) => Messages;
/**
 * Messages from a dictionary, or from a function of an i18n library, which returns `undefined` for a key it lacks.
 *
 * @category constructors
 */
export declare function make(texts: TransInput): Messages;
/**
 * `self`, and `that` for the keys it lacks.
 *
 * @category combinators
 */
export declare const orElse: {
    <R2>(that: Messages<R2>): <R>(self: Messages<R>) => Messages<R | R2>;
    <R, R2>(self: Messages<R>, that: Messages<R2>): Messages<R | R2>;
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
export declare const nested: {
    (name: string): <R>(self: Messages<R>) => Messages<R>;
    <R>(self: Messages<R>, name: string): Messages<R>;
};
/**
 * What to say about an issue. A key without a text stays visible as the key.
 *
 * @category formatting
 */
export declare const format: {
    (issue: ValidationIssue): (self: Messages) => string;
    (self: Messages, issue: ValidationIssue): string;
};
