import { SchemaAST as AST } from "effect";
import type { AnyRenderer } from "../ui/renderer.ts";
import { isBranch } from "./branch.ts";
import type { Model, Spec } from "./form.ts";
import { type Kit } from "./input.ts";
/** The kind that draws the field at a path. Text with days in it isn't plain text, so nothing of an app takes it. */
export declare const chosenAt: (form: Spec, model: Model, path: string) => "autocomplete" | "autocompletemultiple" | "boolean" | "checkboxes" | "color" | "date" | "email" | "multiple" | "number" | "password" | "radio" | "range" | "search" | "select" | "string" | "tel" | "textarea" | "time" | "unknown" | "url";
export declare const isDrawable: (ast: AST.AST) => boolean;
/** The kits of an app: its own renderers, and the built-in ones for every other kind. */
export declare const kitsFor: (own: Readonly<Record<string, AnyRenderer>>) => (kind: string | undefined) => Kit | undefined;
export { isBranch };
export declare const asBranch: (ast: Kit) => Kit;
