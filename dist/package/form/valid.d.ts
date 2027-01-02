import type { InView } from "./types.ts";
/**
 * `undefined` until the current values are checked. Don't disable the submit button with it: people submit to see what
 * to fix.
 */
export declare const isValid: <Name extends string, E, T>(view: InView<Name, E, T>) => boolean | undefined;
