import { travelling } from "../core/session.ts"
import type { Plugin, State } from "./core.ts"

/**
 * For values JSON can't say, such as dates: without it, a form that holds one starts again in the browser, and loses
 * what people typed before the code ran.
 */
export const travel: Plugin<"travel"> = { name: "travel", codec: travelling<State>(["session", "starts", "more"]) }
