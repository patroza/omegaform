import { Predicate } from "effect";
import { noteOf } from "./read.js";
import { lengthIn, say } from "./words.js";
export const emailWords = {
    read: (facts) => {
        const isEmail = noteOf(facts.kind?.leaves[0] ?? [], "format") === "email";
        return isEmail && Predicate.isTagged(facts.last, "InvalidValue") && lengthIn(facts) === undefined
            ? say("validation.email.invalid")
            : undefined;
    },
    texts: { "validation.email.invalid": "Enter an email address like name@example.com" }
};
