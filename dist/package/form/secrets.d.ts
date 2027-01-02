import { type Spec } from "./form.ts";
/** For a schema with a `Schema.Redacted` or a `Schema.RedactedFromValue`. */
export declare const withSecrets: <F extends {
    readonly form: Spec;
}>({ form }: F) => F;
