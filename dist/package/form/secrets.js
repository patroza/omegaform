import { Schema } from "effect";
import { checkFor } from "../core/form/check.js";
import { hiding, opened, unwrapped } from "../core/form/secrets.js";
import { fromSpec } from "./form.js";
/** For a schema with a `Schema.Redacted` or a `Schema.RedactedFromValue`. */
export const withSecrets = ({ form }) => {
    const ast = opened(form.ast);
    const base = hiding(ast, checkFor(Schema.make(ast)));
    const rechecked = form.recheck?.(base, ast);
    // SAFETY: the form takes and gives the same values, and only its secrets are edited in another way.
    return fromSpec({
        ...form,
        ast,
        // SAFETY: a form takes the text of a secret where its schema has a `Redacted`.
        open: unwrapped,
        check: rechecked?.check ?? base,
        ...(rechecked?.filled !== undefined && { filled: rechecked.filled })
    });
};
