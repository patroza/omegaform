import { numbersOf } from "../core/form/limits.js";
import { limitsOf } from "../core/number.js";
export const numericOf = ({ given, kind, label, text }) => {
    const checks = numbersOf(kind);
    return {
        // SAFETY: the types of these inputs take these options.
        ...limitsOf(checks, given),
        integer: checks.integer,
        decimalSeparator: text("form.decimal_separator") ?? ".",
        increase: text("form.increase", { label }) ?? "",
        decrease: text("form.decrease", { label }) ?? ""
    };
};
