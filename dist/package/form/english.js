import { againTexts, every } from "../core/form/all.js";
import { mergeTrans, resolveTrans } from "../core/trans.js";
import { make } from "./dictionary.js";
import { english as ofText } from "./messages.js";
/**
 * Everything any input says, in English: for a draft without a form, and to translate from. A form needs only
 * `english`.
 *
 * @category languages
 */
export const everything = /* @__PURE__ */ /* @__PURE__ */ (() => make([againTexts, ...every.map(({ texts }) => texts)].reduce((all, texts) => mergeTrans(all, resolveTrans(texts)), ofText["~OmegaForm/Messages"])))();
