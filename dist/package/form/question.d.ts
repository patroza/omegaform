import { type Spec } from "./form.ts";
import type { LeavingProps, WithProps } from "./types.ts";
/** For a form inside a `Leaving`: it asks before people lose what they changed. */
export declare const withQuestion: <F extends {
    readonly form: Spec;
}>({ form }: F) => WithProps<F, LeavingProps>;
