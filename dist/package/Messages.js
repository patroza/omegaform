/**
 * What a form says, by key. A page loads only the languages it names.
 *
 * **Example** (Italian, and English for the rest)
 *
 * ```ts
 * const italian = Messages.make({
 *   "validation.empty": "Inserisci un valore",
 *   "validation.string.minLength": ({ minLength }) => `Almeno ${minLength} caratteri`
 * })
 *
 * const messages = Messages.orElse(italian, Messages.english)
 * ```
 */
export { format, make, nested, orElse } from "./form/dictionary.js";
export { everything } from "./form/english.js";
export { fromShared } from "./form/language.js";
export { english } from "./form/messages.js";
