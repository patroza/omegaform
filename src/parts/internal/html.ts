import { Html } from "effect/ui/html"

/** The elements the library draws. They send the page no message, so nobody hands over the `h` of their view. */
export const h: Pick<Html.H<never>, "a" | "div" | "input" | "label" | "li" | "p" | "ul"> =
  // SAFETY: these are the builders of `h` itself, shared by every view. `Html.tags` only lacks their types.
  Html.tags as never
