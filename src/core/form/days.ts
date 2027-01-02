import { Predicate, type SchemaAST as AST } from "effect"
import { isDate } from "./draft.ts"
import { HalfDate } from "./half.ts"
import { mapLeaves } from "./walk.ts"

/**
 * A text that starts with a day, as `Date` reads it the same everywhere: it takes `2024-1-5` for the local midnight.
 * A day that doesn't exist, or an incomplete ISO date like `2024-02`, becomes half a date, which the schema refuses:
 * `Date` turns 31 February into 2 March and `2024-02` into 1 February. Other texts are the schema's.
 */
export const dayIn = (text: string): unknown => {
  const [, year, month = "", day, time = ""] = /^(\d{4})-(\d\d?)(?:-(\d\d?))?(?!\d)(.*)/.exec(text) ?? []
  if (year === undefined) return text
  if (day === undefined) return HalfDate.make({ parts: { day: "", month: `${Number(month)}`, year } })
  const whole = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`
  return new Date(whole).getUTCDate() === Number(day)
    ? `${whole}${time}`
    : HalfDate.make({ parts: { day: `${Number(day)}`, month: `${Number(month)}`, year } })
}

export const wholeDays = (ast: AST.AST, value: unknown): unknown =>
  mapLeaves(ast, value, (held, { leaves }) =>
    Predicate.isString(held) && leaves.some((leaf) => leaf.some(isDate)) ? dayIn(held) : held)
