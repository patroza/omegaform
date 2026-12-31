import { Result } from "effect";
/**
 * `undefined` until the current values are checked. Don't disable the submit button with it: people submit to see what
 * to fix.
 */
export const isValid = (view) => {
    // SAFETY: the view of every form has it.
    const { form, model } = view;
    return model.checked === true
        ? Result.isSuccess(form.check(model.draft)) && form.lacks?.(model) !== true
        : undefined;
};
