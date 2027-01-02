import { Html } from "effect/ui/html";
export declare const MultipleControl: import("effect/ui/Component").Component<"OmegaFormMultiple", {
    readonly selected: readonly string[];
    readonly options: readonly {
        readonly value: import("../../init.ts").Choice;
        readonly key: string;
        readonly label: string;
        readonly remove: string;
    }[];
    readonly labelId: string;
    readonly attrs: {
        readonly [x: string]: string | undefined;
    };
    readonly classes: {
        readonly [x: string]: string | undefined;
    };
}, {
    readonly open: boolean;
}, {
    readonly _tag: "Blurred";
} | {
    readonly _tag: "Chose";
    readonly keys: readonly string[];
} | {
    readonly _tag: "Closed";
} | {
    readonly _tag: "Opened";
}, {
    readonly _tag: "Changed";
    readonly value: readonly import("../../init.ts").Choice[];
} | {
    readonly _tag: "Cleared";
} | {
    readonly _tag: "Left";
}, never, Html.Elements, {}, never>;
