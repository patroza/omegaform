import { withDefaults } from "../core/plain-defaults.ts"
import type { Plugin } from "./core.ts"

/** Starts the form from the defaults the schema declares, under what `initial` says. */
export const defaults: Plugin<"defaults"> = { name: "defaults", fills: withDefaults }
