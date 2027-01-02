import { Schema } from "effect";
import { Command, Component, Renderer, UiSchema, type View } from "effect/ui";
import { Html } from "effect/ui/html";
import { type Classes } from "./classes.ts";
export declare const SummaryMessage: UiSchema.TaggedEnum<{
    readonly ClickedField: Schema.TaggedStruct<"ClickedField", {
        readonly id: Schema.String;
    }>;
}>;
export interface Summary {
    readonly title: string;
    readonly general: ReadonlyArray<string>;
    readonly entries: ReadonlyArray<{
        readonly path: string;
        readonly label: string;
        readonly message: string;
        /** The id of the control when it is on the page, or of the button that adds rows to a list. */
        readonly id: string | undefined;
    }>;
    /** Moves the focus to a control: `.on("click", summary.focus(id), { preventDefault: true })` on a link. */
    readonly focus: (id: string) => typeof SummaryMessage.Type;
}
/**
 * Renders the content of `Errors`, only when there are errors to fix. OmegaForm still provides the outer element, which
 * announces errors and receives focus.
 *
 * @example
 * ```ts
 * const errors: OmegaForm.SummaryView = (h, { entries, focus, general }) =>
 *   h.div(
 *     general.map((message) => h.p.key(message).children(message)),
 *     entries.map(({ id, label, message, path }) =>
 *       h.p.key(path).children(
 *         id === undefined
 *           ? label
 *           : h.a.attr("href", `#${id}`).on("click", focus(id), { preventDefault: true }).children(label),
 *         ` ${message}`
 *       )
 *     )
 *   )
 * ```
 */
export type SummaryView = (h: Html.H<typeof SummaryMessage.Type>, summary: Summary) => View.Content<typeof SummaryMessage.Type>;
export declare const summaryWith: (classes: Classes) => SummaryView;
export declare const Container: Renderer.Ref<HTMLDivElement>;
export declare const FocusControl: Command.Factory<{
    readonly id: string;
}, Component.Noop, false, never>;
