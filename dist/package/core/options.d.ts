import type { Trans } from "./trans.ts";
declare const choice: unique symbol;
/** A value of a list. Opaque, so a renderer of choices can only write one it got from `options`. */
export interface Choice {
    readonly [choice]: true;
}
export type ChoiceValue = string | number | boolean | bigint;
export interface ChoiceOption<V> {
    readonly value: V;
    readonly label: string;
}
export interface FieldOption {
    readonly value: Choice;
    /** The value as text, for an attribute or a key. */
    readonly key: string;
    readonly label: string;
    /** The name of a button that takes the value out, such as "Remove Italy". */
    readonly remove: string;
}
export interface ChoiceTexts {
    /** The name of a button that empties the field, such as "Clear Country". */
    readonly clear: string;
    readonly noMatch: string;
    readonly close: string;
    readonly removed: string;
}
export declare const isValue: (value: unknown) => value is ChoiceValue & Choice;
/** `undefined` for a field nobody chooses from. */
export declare const optionsFor: (declared: ReadonlyArray<unknown> | undefined, given: ReadonlyArray<ChoiceOption<unknown>> | undefined, held: unknown, trans: Trans | undefined) => ReadonlyArray<FieldOption> | undefined;
export declare const textsFor: (label: string, trans: Trans | undefined) => ChoiceTexts;
export {};
