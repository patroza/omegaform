import { readFileSync } from "node:fs"
import { assert, describe, it } from "@effect/vitest"

/** What each module may load. The small form is the first five, and knows nothing above. */
const below: Readonly<Record<string, ReadonlyArray<string>>> = {
  "read": [],
  "draft": ["read"],
  "check": ["read"],
  "form": ["check", "draft", "read"],
  "input": ["draft", "form", "read"],
  "pending": [],
  "number": ["input", "pending"],
  "branch": ["draft", "form", "input", "pending", "read"],
  "messages": ["form", "pending", "read"],
  "save": ["form"]
}

const importsOf = (name: string) =>
  [...readFileSync(`${import.meta.dirname}/../../src/trial/${name}.ts`, "utf8")
    .matchAll(/^(?:import|export) (?!type )[^"]*from "(\.[^"]+)"/gm)].map(([, path = ""]) => path)

describe("each module loads only what is below it", () => {
  it.each(Object.entries(below))("%s", (name, allowed) => {
    const own = importsOf(name).filter((path) => path.startsWith("./")).map((path) => path.slice(2, -3))
    assert.deepStrictEqual(own.filter((path) => !allowed.includes(path)), [])
  })

  it.each(["read", "draft", "check", "form", "input"])("%s takes nothing but paths from the old core", (name) => {
    assert.deepStrictEqual(importsOf(name).filter((path) => path.startsWith("../") && path !== "../core/path.ts"), [])
  })
})
