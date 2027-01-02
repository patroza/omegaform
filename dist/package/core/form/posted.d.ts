import { Result } from "effect";
import type { ServerError, ValidationIssue } from "../issue.ts";
import { type Filled, type KeptRows } from "./blank.ts";
import type { Rules } from "./model.ts";
/**
 * The form as it was sent, for drawing it again: pass it to `Form` as `from`. The passwords and files of the post come
 * back empty: people give those again.
 */
export interface Posted {
    readonly draft: unknown;
    readonly baseline: unknown;
    readonly errors: ReadonlyArray<ValidationIssue>;
    /**
     * Errors found after `read`, such as those of the `Rejected` your service fails with:
     * `{ ...posted.state, rejected: error.errors }`.
     */
    readonly rejected?: ReadonlyArray<ServerError> | undefined;
    /** The rows in the value, by list, when some were left out: `rejected` counts only those. The page has them all. */
    readonly kept?: KeptRows | undefined;
    /** The `initial` passed to `read`, without secrets, so omitted blank fields stay given. */
    readonly from?: unknown;
}
export type Read<T> = {
    readonly ok: true;
    readonly value: T;
    readonly state: Posted;
} | {
    readonly ok: false;
    readonly state: Posted;
};
/** A `FormData` or a `URLSearchParams`. */
export type PostedEntries = Iterable<readonly [name: string, value: string | File]>;
export interface Asked extends Pick<Rules, "ast" | "check"> {
    readonly open?: <V>(initial: V) => V;
    readonly filled?: (draft: unknown) => Filled;
}
export declare const errorsOf: <T>({ ast, check }: Rules & {
    readonly check: Rules["check"];
}, draft: unknown) => Result.Result<T, readonly ValidationIssue[]>;
export declare const readPost: (form: Asked, entries: PostedEntries, given: unknown) => Read<unknown>;
