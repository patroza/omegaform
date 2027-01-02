import { Html } from "effect/ui/html";
import type { Choice } from "../../core/options.ts";
export declare const AutocompleteControl: import("effect/ui/Component").Component<"OmegaFormAutocomplete", {
    readonly multiple: boolean;
    readonly selected: readonly string[];
    readonly options: readonly {
        readonly value: Choice;
        readonly key: string;
        readonly label: string;
        readonly remove: string;
    }[];
    readonly texts: {
        readonly clear: string;
        readonly noMatch: string;
        readonly close: string;
        readonly removed: string;
    };
    readonly labelId: string;
    readonly attrs: {
        readonly [x: string]: string | undefined;
    };
    readonly classes: {
        readonly [x: string]: string | undefined;
    };
}, {
    readonly open: boolean;
    readonly text: string | undefined;
    readonly dropped: string | undefined;
}, {
    readonly _tag: "Blurred";
} | {
    readonly _tag: "Chose";
    readonly keys: readonly string[];
} | {
    readonly _tag: "Closed";
    readonly left: boolean;
} | {
    readonly _tag: "Dropped";
    readonly closing: boolean;
} | {
    readonly _tag: "Entered";
} | {
    readonly _tag: "Opened";
} | {
    readonly _tag: "Typed";
    readonly text: string;
} | {
    readonly _tag: "Unmatched";
}, {
    readonly _tag: "Cleared";
} | {
    readonly _tag: "Left";
} | {
    readonly _tag: "Changed";
    readonly value: readonly [Choice, ...Choice[]];
}, never, Html.Elements, {}, never>;
