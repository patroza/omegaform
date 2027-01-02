import type { Found } from "../core/form/check.ts";
import type { FieldMeta } from "../core/meta.ts";
import type * as Public from "./input-types.ts";
import type { AnyRenderer, Renderer } from "../ui/renderer.ts";
import type { Brings, Model, Spec } from "./form.ts";
import { type Draw } from "./input.ts";
/** About a choice of branch, that is what the union around it says. */
export declare const metaAt: (form: Spec, model: Model, path: string) => FieldMeta | undefined;
/** What a control needs that keeps its own text, such as when to drop it, and the metadata of its field. */
export declare const around: (form: Spec, model: Model, path: string, found: ReadonlyArray<Found>) => readonly [number, FieldMeta | undefined, string[], empty: unknown, ...values: unknown[]];
export declare const drawnWhole: (kindName: string, renderer: AnyRenderer) => Draw;
export declare const brings: Brings;
/**
 * An input of your own, which edits a `V`: the encoded value of the field.
 *
 * **Example** (Text in capitals)
 *
 * ```ts
 * const code = Input.make<string>((h, field) =>
 *   field.wrap(
 *     field.control(h.input)
 *       .value(field.value ?? "")
 *       .on("input", ({ value }) => field.change(value.toUpperCase()))
 *       .on("blur", field.blur())
 *   )
 * )
 *
 * code(form, "voucher")
 * ```
 *
 * @category constructors
 */
export declare const make: <V>(render: Renderer<V>["render"]) => Public.Input<V>;
