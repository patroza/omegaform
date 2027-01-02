import { calledName, callsIn, descendants, isFunction, property } from "../ast.js";
export const noWriteFromSubscription = {
    meta: {
        type: "problem",
        messages: {
            live: "This value changes on its own. Show it next to the form: a `write` during a save can cause the next one to be rejected."
        }
    },
    create: ({ report }) => ({
        CallExpression: ({ arguments: [component] }) => {
            const subscriptions = property(component, "subscriptions");
            const update = property(component, "update");
            if (subscriptions === undefined || update === undefined)
                return;
            handlersOf(update, subscriptions).flatMap(callsIn).filter(isSentWrite).forEach((call) => report({ node: call, messageId: "live" }));
        }
    })
};
/** What handles the messages of `subscriptions`. A component with a single message has one function for all. */
const handlersOf = (update, subscriptions) => isFunction(update)
    ? [update]
    : descendants(subscriptions).flatMap((node) => node.type === "Identifier" ? property(update, node.name) ?? [] : []);
const isSentWrite = (call) => call.type === "CallExpression" && calledName(call) === "write"
    && call.parent.type === "CallExpression" && calledName(call.parent) === "send";
