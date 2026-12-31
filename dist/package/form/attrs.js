/** For a text that isn't prose. */
export const typing = { autocapitalize: "none", autocorrect: "off", spellcheck: "false" };
/** Saving sets `disabled` in `attrs` too. */
export const isLocked = (attrs) => attrs.disabled !== undefined || attrs.readonly !== undefined;
