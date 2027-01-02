import { type At, type Path } from "../core/path.ts";
import type { Initial } from "../core/shape.ts";
import { type Message } from "./form.ts";
import type { Fields } from "./types.ts";
export declare const writing: <V>(path: string, value: V) => Message;
/**
 * The message that writes a field from another component, which is drawn in the view of the form. It counts as an edit.
 * The `path` of a row goes on leading to that row when others go.
 *
 * **Example** (A button that fills in a city)
 *
 * ```ts
 * update: ($) => $.send(AddressForm, Form.write(AddressForm, "city", "Roma"))
 * ```
 */
export declare const write: <Name extends string, E, const P extends string = Path<E>>(_form: Fields<Name, E>, path: P & Path<E>, value: Initial<At<E, P>>) => Message;
