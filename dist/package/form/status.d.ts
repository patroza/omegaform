import type { Drawn } from "./input-types.ts";
import type { Fields } from "./types.ts";
/** Tells screen readers that the form saves, or that a row is gone. Draw it always: they hear what changes in it. */
export declare const status: <Name extends string, E, T>(form: Fields<Name, E, T>) => Drawn<Name>;
