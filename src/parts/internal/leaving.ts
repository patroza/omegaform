import { leavingWith } from "../../form/leaving.ts"
import type { Plain, PlainProps } from "./core.ts"
import { restart } from "./reset.ts"

export { Leaving, type LeavingParts } from "../../ui/leaving.ts"

/** For a form under `Leaving`: people who leave with unsaved changes are asked first. */
export const leaving = leavingWith<Plain, PlainProps, never>({ restart, asks: () => true })
