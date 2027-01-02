import { type Spec } from "./form.ts";
export declare const toBranch: import("./form.ts").Step<{
    readonly path: string;
    readonly value: unknown;
}, never>;
export declare const unions: (form: Spec) => Spec;
/** The input for a branch brings this along. A form needs it for a union without a `_tag`, or without that input. */
export declare const withUnions: <F extends {
    readonly form: Spec;
}>({ form }: F) => F;
