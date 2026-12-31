import { type Step } from "./form.ts";
import type { FormParts, InView } from "./types.ts";
export declare const toStart: Step<unknown>;
export declare const restart: Step<unknown>;
export declare const toEmpty: Step<unknown>;
type Button = <Name extends string, E, T>(form: InView<Name, E, T>) => FormParts<T, E>["reset"];
/** The button that brings back the values the form started from, or last saved. */
export declare const reset: Button;
/** The button that empties the form. */
export declare const clear: Button;
export {};
