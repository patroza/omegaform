import { View } from "effect/ui";
export const marked = (classes, mark, key = mark) => ({
    "data-omega-form": mark,
    class: classes[key]
});
/** A part adds its class to the element's: only from outside can the element's replace the shared one. */
export const replaceable = (part, shared) => View.wrapPart(part, (element) => 
// SAFETY: a builder's `attr` returns the same builder.
part(View.isElementBuilder(element) && element.elementAttrs["class"] !== undefined
    ? element
    : element.attr("class", shared)));
