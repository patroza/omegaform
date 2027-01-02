import type { Drawn } from "./input-types.ts";
import { type SummaryView } from "./summary.ts";
import type { Fields } from "./types.ts";
/**
 * Says what is wrong, with links to the fields. Draw it always: it holds nothing until there are errors, and a refused
 * submit then leads people to it.
 *
 * **Example** (A summary of your own)
 *
 * ```ts
 * Feedback.errors(form, {
 *   view: (h, { entries }) =>
 *     h.ul(entries.map(({ label, message, path }) => h.li.key(path).children(label, " ", message)))
 * })
 * ```
 */
export declare const errors: <Name extends string, E, T>(form: Fields<Name, E, T>, { view }?: {
    readonly view?: SummaryView | undefined;
}) => Drawn<Name>;
