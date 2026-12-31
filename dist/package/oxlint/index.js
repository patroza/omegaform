import { annotateAfterCheck } from "./rules/annotate-after-check.js";
import { branchInputInMatch } from "./rules/branch-input-in-match.js";
import { errorsBeforeButtons } from "./rules/errors-before-buttons.js";
import { lazyKitInRenderer } from "./rules/lazy-kit-in-renderer.js";
import { noBlurValidationEverywhere } from "./rules/no-blur-validation-everywhere.js";
import { noControlInParagraph } from "./rules/no-control-in-paragraph.js";
import { noDisabledSubmit } from "./rules/no-disabled-submit.js";
import { noMakeInView } from "./rules/no-make-in-view.js";
import { noPlaceholder } from "./rules/no-placeholder.js";
import { noWriteFromSubscription } from "./rules/no-write-from-subscription.js";
import { ownedAttrs } from "./rules/owned-attrs.js";
import { rendererComplete } from "./rules/renderer-complete.js";
import { requireAddWithRows } from "./rules/require-add-with-rows.js";
import { requireErrorsOnLargeForm } from "./rules/require-errors-on-large-form.js";
import { requireRootPart } from "./rules/require-root-part.js";
import { requireStatusWithRows } from "./rules/require-status-with-rows.js";
import { requireStatusWithSave } from "./rules/require-status-with-save.js";
import { wrapperComplete } from "./rules/wrapper-complete.js";
// Annotated so that the published types don't name `@oxlint/plugins`.
const plugin = {
    meta: { name: "omega-form" },
    rules: {
        "annotate-after-check": annotateAfterCheck,
        "branch-input-in-match": branchInputInMatch,
        "errors-before-buttons": errorsBeforeButtons,
        "lazy-kit-in-renderer": lazyKitInRenderer,
        "no-blur-validation-everywhere": noBlurValidationEverywhere,
        "no-control-in-paragraph": noControlInParagraph,
        "no-disabled-submit": noDisabledSubmit,
        "no-make-in-view": noMakeInView,
        "no-placeholder": noPlaceholder,
        "no-write-from-subscription": noWriteFromSubscription,
        "owned-attrs": ownedAttrs,
        "renderer-complete": rendererComplete,
        "require-add-with-rows": requireAddWithRows,
        "require-errors-on-large-form": requireErrorsOnLargeForm,
        "require-root-part": requireRootPart,
        "require-status-with-rows": requireStatusWithRows,
        "require-status-with-save": requireStatusWithSave,
        "wrapper-complete": wrapperComplete
    }
};
export default plugin;
