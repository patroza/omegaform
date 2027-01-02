/** How often a form started again: a control that keeps what was typed drops it then. */
import { type Model } from "./model.ts";
import { type Changed } from "./rows.ts";
export declare const startsIn: ({ at }: Model) => number;
/** Where the values it starts from come from. Without it, from the page. */
export type Origin = "empty" | "saved";
/** What is being saved goes on. */
export declare const again: (model: Model, draft: unknown, origin?: {
    readonly ""?: Origin;
}, changed?: Changed, from?: Readonly<Record<string, unknown>>) => Model;
