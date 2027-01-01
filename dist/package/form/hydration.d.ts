import { type Spec } from "./form.ts";
/**
 * For a form on a page that the server draws. When the form holds a value that JSON can't say, such as a file, the
 * server logs which one, and the browser draws the form again from `initial`.
 */
export declare const withHydration: <F extends {
    readonly form: Spec;
}>({ form }: F) => F;
