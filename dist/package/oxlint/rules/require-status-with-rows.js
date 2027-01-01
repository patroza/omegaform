import { callsOf, taken } from "../ast.js";
import { formVisitor } from "../form.js";
export const requireStatusWithRows = {
    meta: {
        type: "problem",
        messages: {
            missing: "Without `Status` screen readers don't hear that the row is gone. Add `{{status}}` after `submit`."
        }
    },
    create: ({ report }) => formVisitor(({ drawn, hasUnseenHelper, names, rows }) => {
        const [remove] = rows.flatMap((row) => callsOf(taken(row.params[0], row), "remove"));
        if (remove === undefined || hasUnseenHelper || drawn("Status").length > 0)
            return;
        report({ node: remove.callee, messageId: "missing", data: { status: names.status } });
    })
};
