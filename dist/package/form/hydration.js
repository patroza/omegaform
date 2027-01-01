import { plain } from "../core/form/json.js";
import { fromSpec } from "./form.js";
/**
 * For a form on a page that the server draws. When the form holds a value that JSON can't say, such as a file, the
 * server logs which one, and the browser draws the form again from `initial`.
 */
export const withHydration = ({ form }) => 
// SAFETY: only the way its state goes to the browser changes.
fromSpec({ ...form, state: plain() });
