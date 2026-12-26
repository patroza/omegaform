import { Schema } from "effect"

// Apart from the form, so a module that only saves leaves the form out of its bundle.
export const Errors = Schema.Array(Schema.Struct({ path: Schema.String, message: Schema.String }))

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
 *     { path: "people.0.email", message: "This address already has an account" }
 *   ]
 * })
 * ```
 */
export class Rejected extends Schema.TaggedError<Rejected, { readonly brand: unique symbol }>()("OmegaForm.Rejected", {
  errors: Errors
}) {}
