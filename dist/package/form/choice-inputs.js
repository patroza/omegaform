import { memoize } from "effect/Function";
import { autocompleteInput, autocompleteMultipleInput } from "../ui/inputs/autocomplete.js";
import { checkboxesInput } from "../ui/inputs/checkboxes.js";
import { multipleInput } from "../ui/inputs/multiple.js";
import { radioInput } from "../ui/inputs/radio.js";
import { selectInput } from "../ui/inputs/select.js";
import { choiceKit, choiceWith, items } from "./choice.js";
import { leavingFirst } from "./press.js";
/* @__NO_SIDE_EFFECTS__ */
export const select = (...args) => choiceWith(selectInput, args);
/* @__NO_SIDE_EFFECTS__ */
export const radio = (...args) => choiceWith(radioInput, args);
/* @__NO_SIDE_EFFECTS__ */
export const checkboxes = (...args) => choiceWith(checkboxesInput, args);
/* @__NO_SIDE_EFFECTS__ */
export const multiple = (...args) => choiceWith(multipleInput, args);
const autocompleteKit = /* @__PURE__ */ /* @__PURE__ */ (() => memoize((renderer) => ({
    ...choiceKit(renderer),
    brings: (form, from, page) => leavingFirst(items(form, from, page))
})))();
/* @__NO_SIDE_EFFECTS__ */
export const autocomplete = (...args) => choiceWith(autocompleteInput, args, autocompleteKit);
/* @__NO_SIDE_EFFECTS__ */
export const autocompleteMultiple = (...args) => choiceWith(autocompleteMultipleInput, args, autocompleteKit);
