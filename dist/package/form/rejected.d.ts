import { Schema } from "effect";
export declare const Errors: Schema.$Array<Schema.Struct<{
    readonly path: Schema.String;
    /** What people read, unless `trans` has a text for `key`. */
    readonly message: Schema.String;
    /** Looked up in `trans`, for a form in several languages, such as `signup.errors.taken`. */
    readonly key: Schema.optionalKey<Schema.refine<`${string}.errors.${string}`, Schema.String>>;
    /** The values the translation puts in its text. */
    readonly params: Schema.optionalKey<Schema.$Record<Schema.String, Schema.Union<readonly [Schema.String, Schema.Finite]>>>;
}>>;
declare const Rejected_base: Schema.Class<Rejected, Schema.TaggedStruct<"OmegaForm.Rejected", {
    readonly errors: Schema.$Array<Schema.Struct<{
        readonly path: Schema.String;
        /** What people read, unless `trans` has a text for `key`. */
        readonly message: Schema.String;
        /** Looked up in `trans`, for a form in several languages, such as `signup.errors.taken`. */
        readonly key: Schema.optionalKey<Schema.refine<`${string}.errors.${string}`, Schema.String>>;
        /** The values the translation puts in its text. */
        readonly params: Schema.optionalKey<Schema.$Record<Schema.String, Schema.Union<readonly [Schema.String, Schema.Finite]>>>;
    }>>;
}>, import("effect/Cause").YieldableError & {
    readonly brand: unique symbol;
}>;
/**
 * The error `save` fails with when the server rejects the values. An error with a field path is shown on that field
 * until the field or an enclosing list or struct changes. For example, adding a row to a list hides the errors in all
 * its rows. An empty path applies to the whole form and appears only in `Errors`.
 *
 * @example
 * ```ts
 * new OmegaForm.Rejected({
 *   errors: [
 *     { path: "", message: "Your account was not created" },
 *     { path: "people.0.email", message: "This address already has an account", key: "signup.errors.taken" }
 *   ]
 * })
 * ```
 */
export declare class Rejected extends Rejected_base {
}
export {};
