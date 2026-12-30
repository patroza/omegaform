import { Schema } from "effect"
import type { Form } from "../../src/parts/Form.ts"
import { make, type Spec } from "../../src/parts/internal/core.ts"

/** A form of `spec`, for features that have no `Form.with…` function. */
export const build = <T, E, R = never>(
  name: string,
  schema: Schema.Codec<T, E>,
  spec: Partial<Spec<R>> = {}
): Form<T, E, "Form.withSave", R> =>
  // SAFETY: a form is this component. The state of these tests is plain JSON, or they give a codec.
  make<R>({ name, schema, codec: Schema.Unknown as Schema.Codec<never, unknown>, ...spec }) as never
