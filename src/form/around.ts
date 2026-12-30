import { LeavingKey } from "../ui/unsaved.ts"

/**
 * What does nothing for a form inside it that lacks a plug-in, by the name of that plug-in. Types can't see what is
 * around a form, so the form looks for these itself.
 */
export const around = {
  leaving: { provider: LeavingKey, optional: true }
} as const

/** What the form read from them: `undefined` where it stands in none. */
export type Around = Readonly<Record<string, number | undefined>>
