---
name: omegaform
description: Use when writing, changing or reviewing a form built with @omega-effect/form (OmegaForm) on Effect UI, including saving, server errors, multi-step forms, file uploads and translations.
---

# OmegaForm

What TypeScript and oxlint do not check. For the rest, follow the types and run both.

- **What forms share:** Put `wrapper`, `errors`, `classes` and `inputs` in one base with `OmegaForm.extend`, and make forms from it. A group of forms that needs more extends that base. A form that shares nothing uses `OmegaForm.make`.
- **Saving:** Put saving in `save`, not in the page. Always finish with success or `Rejected`. Set a timeout on every request.
- **Success message:** Keep a `role="status"` element on the page even when empty. Clear it on each submit. If you replace the form, move focus to the confirmation.
- **Unsaved changes:** Put one `OmegaForm.Leaving` in the app's layout, around the pages, and nothing in the pages. Pass `askBeforeLeaving: false` to forms with nothing to lose, such as a search. A dialog with a form needs its own `Leaving`. An editor that isn't an OmegaForm reports with `OmegaForm.Unsaved`: on `Discarded`, always end with `dirty: false`, or with `refused: true` when it fails. Set `closing` back to `false` on `Stayed`. Write buttons that say what happens ("Keep editing", "Discard changes"), not "OK" and "Cancel".
- **Another record or version:** Change `key` on `Form`. A new `initial` alone does nothing, unless `make` got `followInitial: true`: then a form with nothing unsaved takes it. Use that when others can save the same record.
- **When people cannot edit:** Show values as text, not a disabled form.
- **Reset or clear button:** Do not add one. People rarely need it and may lose their work by mistake. Add one only for a strong reason, such as "Start a new ticket" on a form copied from another ticket.
- **Yes or no:** Use `Schema.Boolean` (a checkbox) to turn something on. Use `Schema.Literals([true, false])` for a question, because an unchecked checkbox answers "No". Never use a toggle switch.
- **Steps:** Use one `make` per step, without `save`. Store answers in the page and pass them back encoded as `initial`. Always end with a review step: a form on the full schema with `save` and no `Input`. Show every answer as text (mask secrets) with a button to edit each step.
- **Files:** Do not use `accept`. It hides files without explaining why. Check type and size in the schema with messages that say how to fix errors. Write the limits in `hint`.
- **Without JavaScript:** On a page drawn on the server, read the browser's own post with `OmegaForm.read(form, data)`. Declare passwords as `Schema.Redacted`, so they never go back to the page. Avoid `autocomplete`, `autocompletemultiple` and `multiple`, which need JavaScript.
- **Languages:** Define each form once. In `extend`, set `trans: { from, texts }`: `from` is the provider the app already shares its language with, `texts` turns what it shares into messages. Give the errors of `Rejected` a `key` and `params`, with an English `message`. Label keys have no row numbers: `people.0.city` uses `<namespace>.fields.people.city`.
