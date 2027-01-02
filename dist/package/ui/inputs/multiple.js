import { Component } from "effect/ui";
import { renderer } from "../renderer.js";
import { checkboxesInput } from "./checkboxes.js";
import { simplerWith } from "./simpler.js";
const MultipleControl = /* @__PURE__ */ (() => Component.lazy("OmegaFormMultiple", () => import("./multiple-control.js").then((module) => module.MultipleControl)))();
export const multipleInput = /* @__PURE__ */ (() => renderer((h, f) => {
    const held = Array.isArray(f.value) ? f.value : [];
    const chosen = f.options.filter(({ value }) => held.includes(value));
    return f.wrap(MultipleControl(h, {
        props: {
            selected: chosen.map(({ key }) => key),
            options: f.options,
            labelId: f.labelId,
            attrs: f.attrs,
            classes: f.classes
        },
        onEmit: {
            Changed: ({ value }) => f.change(value),
            Cleared: () => f.clear(),
            Left: () => f.blur()
        },
        fallback: simplerWith(h, f, chosen, checkboxesInput)
    }));
}))();
