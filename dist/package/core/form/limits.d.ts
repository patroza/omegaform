import { type SchemaAST as AST } from "effect";
import type { Checks } from "../number.ts";
import { type Kind } from "./read.ts";
interface Limit {
    readonly name: string;
    readonly isDate: boolean;
    readonly least: unknown;
    readonly most: unknown;
    readonly isAbove: boolean;
    readonly isBelow: boolean;
}
export declare const limitIn: ({ filter }: {
    readonly filter: AST.Filter<never>;
}) => Limit;
export declare const isLow: ({ isAbove, least, most }: Limit, value: number, of?: (limit: unknown) => number) => boolean;
export declare const longest: (kind: Kind | undefined) => number;
export declare const shortest: (kind: Kind | undefined) => number;
/** Every check applies, so the strongest one is the limit. */
export declare const numbersOf: (kind: Kind | undefined) => Checks;
export {};
