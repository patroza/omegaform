/** Half a value sits in the draft, so the schema refuses it. */
import { Predicate, Schema } from "effect";
import { DateParts } from "../date.js";
import { remove, set } from "../path.js";
export const HalfDate = /* @__PURE__ */ (() => Schema.TaggedStruct("PendingDate", { parts: DateParts }))();
export const HalfNumber = /* @__PURE__ */ (() => Schema.TaggedStruct("PendingNumber", { text: Schema.String }))();
export const HalfTime = /* @__PURE__ */ (() => Schema.TaggedStruct("PendingTime", { text: Schema.String }))();
const texts = { PendingNumber: "text", PendingTime: "text", PendingDate: "parts" };
/** A struct of the schema may have the same tag. */
export const isHalf = (value) => Object.entries(texts).some(([tag, field]) => Predicate.isTagged(value, tag) && field in value);
export const withoutHalf = (value) => {
    if (isHalf(value))
        return Predicate.isTagged(value, "PendingNumber") ? value : undefined;
    if (!Predicate.isObject(value) && !Array.isArray(value))
        return value;
    return Object.entries(value).reduce((made, [name, held]) => {
        const next = withoutHalf(held);
        if (Object.is(next, held))
            return made;
        // A row keeps its place.
        return next === undefined && !Array.isArray(value) ? remove(made, name) : set(made, name, next);
    }, value);
};
