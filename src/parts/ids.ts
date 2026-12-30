import type { Plugin } from "./core.ts"

/**
 * Ids of your own for the controls, such as for links from other pages: `ids((path) => "contact-" + path)`. Two of
 * these forms on one page would share them.
 */
export const ids = (idOf: (path: string) => string): Plugin<"ids"> => ({ name: "ids", idOf })
