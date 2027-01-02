import { formVisitor } from "../form.js";
export const requireRootPart = {
    meta: {
        type: "problem",
        messages: {
            missing: "Without `root` nothing submits this form. Wrap the fields: `root(h.form).children(…)`."
        }
    },
    create: ({ report }) => formVisitor(({ call, hasUnseenHelper, part }) => {
        if (!hasUnseenHelper && part("root").length === 0)
            report({ node: call.callee, messageId: "missing" });
    })
};
