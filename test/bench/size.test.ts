import { describe, expect, it } from "vitest"
import { entries, measure } from "../../bench/size.ts"

describe("what a form adds to a page", () => {
  it.each(Object.entries(entries))("%s stays within its limit and loads only what it uses", async (name, entry) => {
    expect((await measure(name, entry)).problems).toEqual([])
  }, 60_000)
})
