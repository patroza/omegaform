import { Predicate } from "effect";
import { ancestors, calledName, descendants, haveSameItems, isOnMatch, rowsIn } from "../ast.js";
import { formVisitor } from "../form.js";
export const branchInputInMatch = {
    meta: {
        type: "problem",
        messages: {
            outside: "`{{path}}` and `{{other}}` belong to different branches. Draw each one only on its own branch, inside `Match.tag`."
        }
    },
    create: ({ report, sourceCode }) => {
        const pathOf = ({ call, path }) => {
            if (path?.type === "Literal" && Predicate.isString(path.value))
                return [{ call, text: path.value, rows: [] }];
            if (path?.type !== "TemplateLiteral")
                return [];
            const rows = path.expressions.flatMap(rowsIn);
            if (rows.includes(undefined))
                return [];
            return [{ call, text: sourceCode.getText(path).slice(1, -1), rows }];
        };
        return formVisitor(({ drawn, isKept, view }) => {
            const paths = drawn("Input").filter(({ call }) => !isKept(call)).flatMap(pathOf);
            paths.filter(({ call }) => !isOnBranch(call, view)).forEach((path) => {
                const other = paths.find((candidate) => isUnder(candidate, path) || isUnder(path, candidate));
                if (other === undefined)
                    return;
                report({ node: path.call, messageId: "outside", data: { path: path.text, other: other.text } });
            });
        });
    }
};
const isUnder = (path, container) => path.text.startsWith(`${container.text}.`)
    && haveSameItems(path.rows, container.rows);
const isOnBranch = (call, view) => ancestors(call, view).some((around) => {
    if (around.type === "CallExpression")
        return isOnMatch(around) || calledName(around) === "match";
    if (around.type === "LogicalExpression")
        return around.operator === "&&";
    if (around.type === "BlockStatement")
        return around.body.some((statement) => leavesBefore(statement, call));
    return ["ConditionalExpression", "IfStatement", "SwitchStatement"].includes(around.type);
});
/** `if (home) return …` above: what follows is on the other branch. */
const leavesBefore = (statement, call) => (statement.type === "IfStatement" || statement.type === "SwitchStatement")
    && statement.range[1] <= call.range[0]
    && descendants(statement).some(({ type }) => type === "ReturnStatement");
