import { type Spec } from "./form.ts";
/**
 * Lets the browser post the form once it is right, as it does before the code of the page has loaded: to the `action`
 * of the form, and on to the page that answers. Only what has a `name` is sent, and not the button that was pressed.
 */
export declare const withNativePost: <F extends {
    readonly form: Spec;
}>({ form }: F) => F;
