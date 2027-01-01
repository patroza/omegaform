export interface Limits {
    readonly min: number | undefined;
    readonly max: number | undefined;
    readonly step: number;
    readonly largeStep: number;
}
export declare const parseNumber: (text: string) => number | undefined;
export declare const formatNumber: (value: number, separator: string) => string;
export declare const finiteIn: (value: unknown) => number | undefined;
export interface Checks {
    readonly integer: boolean;
    readonly minimum?: number | undefined;
    readonly maximum?: number | undefined;
    readonly exclusiveMinimum?: number | undefined;
    readonly exclusiveMaximum?: number | undefined;
}
export declare const limitsOf: ({ exclusiveMaximum: below, exclusiveMinimum: above, integer, maximum, minimum }: Checks, options: { readonly [K in "min" | "max" | "step"]?: number | undefined; }) => Limits;
/** The value `by` away, within the limits. One already at or past the limit it is heading for stays. */
export declare const stepNumber: (value: number | undefined, by: number, { max, min }: Limits) => number;
