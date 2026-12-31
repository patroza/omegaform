/** What people typed stays on screen while it says the value: `1,50` isn't rewritten as `1.5`. */
import { type Step } from "./form.ts";
import type { Field } from "./input.ts";
/** What the inputs keep that show something else than the value: the text, that people left it, and what was said. */
export declare const keeps: string[];
export declare const keptOf: ({ kept }: Field) => {
    typed: unknown;
    isLeft: boolean;
    said: unknown;
};
/** Changes a value, and keeps how it was typed under the name `typed` of the state. */
export declare const type: Step<{
    readonly path: string;
    readonly value: unknown;
    readonly typed: unknown;
}>;
