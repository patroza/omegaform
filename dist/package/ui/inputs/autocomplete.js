import { Component } from "effect/ui";
import { renderer } from "../renderer.js";
import { checkboxesInput } from "./checkboxes.js";
import { selectInput } from "./select.js";
import { simplerWith } from "./simpler.js";
const AutocompleteControl = /* @__PURE__ */ (() => Component.lazy("OmegaFormAutocomplete", () => import("./autocomplete-control.js").then((module) => module.AutocompleteControl)))();
/** As they were picked: Backspace takes out the last one. */
const chosenOf = ({ options }, held) => held.flatMap((value) => options.find((option) => option.value === value) ?? []);
const propsOf = ({ attrs, classes, labelId, options, texts }, chosen) => ({ selected: chosen.map(({ key }) => key), options, texts, labelId, attrs, classes });
export const autocompleteInput = /* @__PURE__ */ (() => renderer((h, f) => {
    const chosen = chosenOf(f, [f.value]);
    return f.wrap(AutocompleteControl(h, {
        props: { multiple: false, ...propsOf(f, chosen) },
        onEmit: {
            Changed: ({ value: [value] }) => f.change(value),
            Cleared: () => f.clear(),
            Left: () => f.blur()
        },
        fallback: simplerWith(h, f, chosen, selectInput)
    }));
}))();
export const autocompleteMultipleInput = /* @__PURE__ */ (() => renderer((h, f) => {
    const chosen = chosenOf(f, Array.isArray(f.value) ? f.value : []);
    return f.wrap(AutocompleteControl(h, {
        props: { multiple: true, ...propsOf(f, chosen) },
        onEmit: {
            Changed: ({ value }) => f.change(value),
            Cleared: () => f.clear(),
            Left: () => f.blur()
        },
        fallback: simplerWith(h, f, chosen, checkboxesInput)
    }));
}))();
