import type { Inside } from "./form.ts";
/** With both, with the form first, or with the path first. */
export declare const partsAt: <Options, Parts>(partsOf: (form: Inside, path: string, options?: Options) => Parts, args: ReadonlyArray<unknown>) => never;
