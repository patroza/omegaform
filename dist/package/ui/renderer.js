import { Schema } from "effect";
import { UiSchema } from "effect/ui";
export const InputMessage = /* @__PURE__ */ (() => UiSchema.TaggedEnum({
    Changed: { value: Schema.Unknown },
    Cleared: {},
    Left: {}
}))();
/**
 * Defines a custom control that edits a `V`: the encoded value of the field, or the value inside a `Redacted`. Register
 * it under a name in the `inputs` of `init`, then select it with `kind`.
 *
 * @example
 * ```ts
 * const code = OmegaForm.renderer<string>((h, f) =>
 *   f.wrap(
 *     f.control(h.input)
 *       .value(f.value ?? "")
 *       .on("input", ({ value }) => f.change(value))
 *       .on("blur", f.blur())
 *   )
 * )
 *
 * const form = OmegaForm.init({ inputs: { code } })
 * ```
 */
export const renderer = (render) => ({ render });
