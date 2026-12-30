import { travelling } from "../../core/session.ts"
import type { State } from "./core.ts"

/**
 * For values JSON can't say, such as dates: without it, a form that holds one starts again in the browser, and loses
 * what people typed before the code ran.
 */
export const travel = travelling<State>(["session", "starts", "more"])
