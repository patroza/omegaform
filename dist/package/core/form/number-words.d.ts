import { type Words } from "./words.ts";
export declare const isHalfNumber: <I>(input: I) => input is I & {
    readonly _tag: "PendingNumber";
    readonly text: string;
};
export declare const numberWords: Words;
