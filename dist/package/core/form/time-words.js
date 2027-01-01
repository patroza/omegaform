import { Schema } from "effect";
import { HalfTime } from "./half.js";
import { say } from "./words.js";
export const isHalfTime = /* @__PURE__ */ (() => Schema.is(HalfTime))();
export const timeWords = {
    read: ({ held }) => isHalfTime(held) ? say("validation.time.expected") : undefined,
    texts: { "validation.time.expected": "Enter a time like 14:30" }
};
