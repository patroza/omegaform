/** Half a value sits in the draft, so the schema refuses it. */
import { Schema } from "effect";
export declare const HalfDate: Schema.TaggedStruct<"PendingDate", {
    readonly parts: Schema.Struct<{
        readonly day: Schema.String;
        readonly month: Schema.String;
        readonly year: Schema.String;
    }>;
}>;
export declare const HalfNumber: Schema.TaggedStruct<"PendingNumber", {
    readonly text: Schema.String;
}>;
export declare const HalfTime: Schema.TaggedStruct<"PendingTime", {
    readonly text: Schema.String;
}>;
/** A struct of the schema may have the same tag. */
export declare const isHalf: (value: unknown) => boolean;
export declare const withoutHalf: (value: unknown) => unknown;
