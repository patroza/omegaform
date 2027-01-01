import { Schema } from "effect";
import type { Params } from "./trans.ts";
/** What was typed of a date, one text for each part. */
export declare const DateParts: Schema.Struct<{
    readonly day: Schema.String;
    readonly month: Schema.String;
    readonly year: Schema.String;
}>;
export type DateParts = typeof DateParts.Type;
export type DatePart = keyof DateParts;
interface DateProblem {
    readonly key: "validation.date.missing" | "validation.date.day" | "validation.date.month" | "validation.date.year";
    readonly params?: Params;
    /** The parts to fix. */
    readonly parts: ReadonlyArray<DatePart>;
}
/** What to fix first, or `undefined` when the date exists. */
export declare const dateProblem: (typed: DateParts) => DateProblem | undefined;
/** `YYYY-MM-DD`, or `undefined` when there is a problem. */
export declare const writeDate: (typed: DateParts) => string | undefined;
/** Without leading zeros in day and month. Text that isn't a date goes whole in `day`. */
export declare const readDate: (text: string) => DateParts;
/** Whether the text of a date has a time after it. */
export declare const hasTime: (text: string) => boolean;
export {};
