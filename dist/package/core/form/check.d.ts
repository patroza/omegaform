import { Result, Schema, type SchemaIssue } from "effect";
import type { Said } from "./words.ts";
export interface Found {
    readonly path: string;
    readonly issues: ReadonlyArray<SchemaIssue.Issue>;
    readonly said?: Said;
    /** The value it is about, when the draft has another one there. */
    readonly held?: unknown;
    readonly isSecret?: boolean;
}
/** With `isTaken` the value goes out of the form, which then must not give the same one again. */
export type Check<T> = (draft: unknown, isTaken?: boolean) => Result.Result<T, ReadonlyArray<Found>>;
export declare const checkFor: <T, E>(schema: Schema.Codec<T, E>) => Check<T>;
