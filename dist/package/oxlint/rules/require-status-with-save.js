import { formVisitor } from "../form.js";
export const requireStatusWithSave = {
    meta: {
        type: "problem",
        messages: {
            missing: "Without `Status` screen readers don't hear that the form is saving. Add `{{status}}` after `submit`."
        }
    },
    create: ({ report }) => formVisitor(({ call, drawn, hasUnseenHelper, names, saves }) => {
        if (!saves || hasUnseenHelper || drawn("Status").length > 0)
            return;
        report({ node: call.callee, messageId: "missing", data: { status: names.status } });
    })
};
