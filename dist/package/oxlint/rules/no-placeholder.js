import { isUndefined } from "../ast.js";
import { attributeOf } from "../form.js";
export const noPlaceholder = {
    meta: {
        type: "suggestion",
        messages: {
            placeholder: "A placeholder goes away as soon as people type. Use `hint`, which stays: `{ hint: \"…\" }`."
        }
    },
    create: ({ report }) => ({
        CallExpression: (call) => {
            const value = attributeOf(call, "placeholder");
            if (value !== undefined && !isUndefined(value))
                report({ node: value, messageId: "placeholder" });
        }
    })
};
