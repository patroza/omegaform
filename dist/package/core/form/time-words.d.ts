import { type Words } from "./words.ts";
export declare const isHalfTime: <I>(input: I) => input is I & {
    readonly _tag: "PendingTime";
    readonly text: string;
};
export declare const timeWords: Words;
