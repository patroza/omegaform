import { Schema } from "effect";
import { Component, type View } from "effect/ui";
/** The last control focused in a form. A cell: in the model, every focus would draw the page again. */
interface LastFocus {
    element: HTMLElement | undefined;
}
declare const LastFocus: Schema.declare<LastFocus, LastFocus>;
export type LeavingParts = {
    /** Someone wants to leave and would lose changes: draw your question. It stays `false` while a form is saving. */
    readonly asking: boolean;
    /** Put it around the question, or on it: Escape stays. */
    readonly question: View.Part<"div", []>;
    /** The button that stays: `stay(h.button).children("Keep editing")`. The focus goes back to the form. */
    readonly stay: View.Part<"button", []>;
    /** The button that resets the forms and goes on to where people wanted. */
    readonly discard: View.Part<"button", []>;
};
/**
 * Keeps people from losing unsaved changes when they close the tab, follow a link or close a dialog. Put one in the
 * layout of the app, around the pages: it looks after every form in them, with one question. It draws nothing: the
 * question and its words are yours. A form with nothing to lose takes `askBeforeLeaving: false`.
 *
 * Links need the router of Effect UI. Without it, closing the tab and a dialog still work. For the tab the browser
 * asks, with its own words.
 *
 * A dialog with a form needs its own `Leaving`. To close it, set `closing` instead of closing it, then
 * listen: `Closed` when it can close, `Stayed` when people stay. On both set `closing` back to `false`.
 *
 * @example
 * ```ts
 * OmegaForm.Leaving(h, {
 *   view: ({ asking, discard, question, stay }) =>
 *     h.div(
 *       drawPage(h, route),
 *       asking
 *         ? question(h.div.attr("role", "alert")).children(
 *           h.p("Your changes aren't saved"),
 *           stay(h.button).children("Keep editing"),
 *           discard(h.button).children("Discard changes")
 *         )
 *         : null
 *     )
 * })
 * ```
 */
export declare const Leaving: Component.Headless<{
    readonly closing?: boolean | undefined;
}, {
    readonly _tag: "Closed";
} | {
    readonly _tag: "Stayed";
}, LeavingParts, never, {
    readonly _tag: "DiscardedInside";
}, Component.Shared<"OmegaFormLeaving">, number, {
    readonly form: string;
    readonly dirty: boolean;
    readonly saving: boolean;
    readonly refused: boolean;
}, Component.SharedKey<"OmegaFormLeaving", number, import("./unsaved.ts").LeavingInside, import("./unsaved.ts").Unsaved, Component.Shared<"OmegaFormLeaving">>, {
    readonly unsaved: {
        readonly dirty: boolean;
        readonly saving: boolean;
        readonly refused: readonly string[];
    };
    readonly target: {
        readonly _tag: "Navigate";
        readonly href: string;
        readonly replace: boolean;
    } | {
        readonly _tag: "Load";
        readonly href: string;
    } | {
        readonly _tag: "Go";
        readonly index: number;
    } | {
        readonly _tag: "Close";
    } | undefined;
    readonly known: readonly string[];
    readonly discarded: number;
    readonly released: boolean;
    readonly last: LastFocus;
}, {
    readonly _tag: "Went";
} | {
    readonly _tag: "Asked";
    readonly target: {
        readonly _tag: "Navigate";
        readonly href: string;
        readonly replace: boolean;
    } | {
        readonly _tag: "Load";
        readonly href: string;
    } | {
        readonly _tag: "Go";
        readonly index: number;
    } | {
        readonly _tag: "Close";
    };
} | {
    readonly _tag: "ClickedDiscard";
} | {
    readonly _tag: "ClickedStay";
} | {
    readonly _tag: "DiscardedAbove";
} | {
    readonly _tag: "DiscardedInside";
} | {
    readonly _tag: "Reported";
    readonly unsaved: {
        readonly dirty: boolean;
        readonly saving: boolean;
        readonly refused: readonly string[];
    };
} | {
    readonly _tag: "Superseded";
} | {
    readonly _tag: "Withdrawn";
}, {}>;
export {};
