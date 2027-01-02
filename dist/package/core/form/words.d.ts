import { type SchemaIssue } from "effect";
import type { Messages as Texts, Params, ValidationKey } from "../trans.ts";
import type { Kind } from "./read.ts";
export type Said = {
    readonly key: ValidationKey;
    readonly params?: Params;
} | {
    readonly message: string;
    readonly key?: string;
    readonly params?: Params;
};
export interface Facts {
    /** The innermost issue, unless the server is who refuses. */
    readonly last: SchemaIssue.Issue | undefined;
    readonly filter: SchemaIssue.Filter | undefined;
    readonly held: unknown;
    readonly kind: Kind | undefined;
    readonly isSecret: boolean | undefined;
}
export interface Words {
    readonly read: (facts: Facts) => Said | undefined;
    readonly texts: Texts;
}
export declare const say: (key: ValidationKey, params?: Params) => Said;
/** What the check saw: a schema can trim a text first. One asked without `reportInput` doesn't say it. */
export declare const seenIn: ({ filter, held }: Facts) => unknown;
export declare const lengthIn: (facts: Facts) => {
    count: number;
    isLow: boolean;
    least: number;
    most: number;
} | undefined;
