import type { Component } from "effect/ui";
import type { Html } from "effect/ui/html";
import type { FieldOption } from "../../core/options.ts";
import type { Drawn, Field, InputMessage, Renderer } from "../renderer.ts";
/** What stands in for a control whose code is on its way, or `simpler`, which works, when it doesn't arrive. */
export declare const simplerWith: <V>(h: Html.H<InputMessage>, f: Field<V>, selected: ReadonlyArray<FieldOption>, simpler: Renderer<V>) => (result: Component.Lazy.Result) => Drawn;
