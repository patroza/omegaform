import { assert, describe, it } from "@effect/vitest"
import { Effect, Result, Schema } from "effect"
import { pendingNumber } from "../../src/core/draft.ts"
import { type Engine, fullEngine } from "../../src/core/engine.ts"
import { smallEngine } from "../../src/core/small.ts"
import type { Trans } from "../../src/core/trans.ts"
import { OmegaForm } from "../../src/index.ts"

const { number, radio } = OmegaForm.part
const small = smallEngine([number, radio].flatMap(({ knows }) => knows ?? []))

const Text = Schema.String.check(Schema.isMinLength(2), Schema.isMaxLength(5))
const Email = Schema.String.pipe(Schema.annotate({ format: "email", title: "Your address" }))

/** What a small form reads. Each has to give what the full one gives: the tree, the start, the edits and the errors. */
const Everyday = Schema.Struct({
  name: Text,
  code: Schema.String.check(Schema.isBetweenLength(2, 4)),
  any: Schema.String,
  email: Email.check(Schema.isPattern(/@/)),
  note: Schema.NullOr(Schema.String),
  maybe: Schema.optionalKey(Text),
  unset: Schema.UndefinedOr(Schema.String),
  loose: Schema.optional(Schema.NullOr(Schema.String)),
  secret: Schema.RedactedFromValue(Text),
  agreed: Schema.Boolean,
  level: Schema.String.pipe(Schema.withConstructorDefault(Effect.succeed("Medium"))),
  size: Schema.Literals(["S", "M"]).annotate({ title: "Your size" }),
  other: Schema.NullOr(Schema.Literals(["", "a"])),
  count: Schema.Finite.check(Schema.isInt(), Schema.isBetween({ minimum: 1, maximum: 3 })),
  price: Schema.NullOr(Schema.Finite.check(Schema.isGreaterThan(0), Schema.isLessThanOrEqualTo(9))),
  said: Schema.String.check(Schema.makeFilter((text) => text === "yes" || "Say yes")),
  written: Schema.String.check(
    Schema.isMinLength(3, { message: "Three, please", key: "app.errors.three", params: { least: 3 } })
  ),
  address: Schema.Struct({ city: Text, zip: Schema.optionalKey(Schema.String) }),
  extra: Schema.optionalKey(Schema.Struct({ street: Text, door: Schema.String }))
})

const schemas: Readonly<Record<string, Schema.Top>> = {
  Everyday,
  "a secret in a union": Schema.Struct({ pin: Schema.NullOr(Schema.RedactedFromValue(Text)) })
}

const edits: ReadonlyArray<readonly [path: string, value: unknown]> = [
  ["name", "A"],
  ["name", ""],
  ["name", "Ada"],
  ["code", "12345"],
  ["email", "nobody"],
  ["note", "x"],
  ["note", ""],
  ["maybe", "x"],
  ["maybe", ""],
  ["unset", "x"],
  ["unset", ""],
  ["loose", "x"],
  ["loose", undefined],
  ["secret", "1"],
  ["agreed", true],
  ["level", ""],
  ["size", "L"],
  ["size", "S"],
  ["size", undefined],
  ["other", ""],
  ["other", undefined],
  ["count", 1.5],
  ["count", 9],
  ["count", pendingNumber("1,")],
  ["price", 0],
  ["price", pendingNumber("-")],
  ["price", undefined],
  ["said", "no"],
  ["written", "ab"],
  ["address.city", "R"],
  ["address.zip", "1"],
  ["address.zip", ""],
  ["extra.street", "Main"],
  ["extra", undefined],
  ["address", { city: "Oslo" }]
]

const keys: Trans = (key, params) => params === undefined ? key : `${key} ${JSON.stringify(params)}`

/** The errors in a set order: a form shows them by field. */
const errorsOf = (engine: Engine, schema: Schema.Top, draft: unknown, trans?: Trans) => {
  const result = engine.issuesFor(schema as Schema.Codec<unknown>, engine.describe(schema, "Test"))(draft)
  return Result.isFailure(result)
    ? result.failure.map((issue) => engine.format(issue, trans)).sort((a, b) => a.path.localeCompare(b.path))
    : []
}

describe("a small form reads what the full one reads", () => {
  it("as the same tree", () => {
    const root = small.describe(Everyday, "Test")
    const full = fullEngine.describe(Everyday, "Test")
    assert(root.type === "struct" && full.type === "struct")
    assert.deepStrictEqual(Object.keys(root.fields), Object.keys(full.fields))
    for (const [name, node] of Object.entries(root.fields)) {
      const { ast: _, ...own } = node
      const { ast: __, ...expected } = full.fields[name]!
      if (own.type !== "struct") assert.deepStrictEqual(own, expected, name)
    }
  })

  for (const [name, schema] of Object.entries(schemas)) {
    it(`from the same start: ${name}`, () => {
      const [root, full] = [small.describe(schema, "Test"), fullEngine.describe(schema, "Test")]
      for (const initial of [undefined, {}, { name: "Ada", address: { city: "Oslo" } }, { note: "x", extra: {} }]) {
        const [mine, theirs] = [small.init(root, initial), fullEngine.init(full, initial)]
        assert.deepStrictEqual(mine.draft, theirs.draft)
        assert.deepStrictEqual(errorsOf(small, schema, mine.draft), errorsOf(fullEngine, schema, theirs.draft))
      }
    })
  }

  it("through the same edits, with the same errors", () => {
    const [root, full] = [small.describe(Everyday, "Test"), fullEngine.describe(Everyday, "Test")]
    let [mine, theirs] = [small.init(root), fullEngine.init(full)]
    for (const [path, value] of edits) {
      mine = small.change(root, mine, path, value)
      theirs = fullEngine.change(full, theirs, path, value)
      const step = `${path} = ${JSON.stringify(value)}`
      assert.deepStrictEqual(mine.draft, theirs.draft, step)
      assert.deepStrictEqual([...mine.edited].sort(), [...theirs.edited].sort(), step)
      assert.deepStrictEqual(errorsOf(small, Everyday, mine.draft), errorsOf(fullEngine, Everyday, theirs.draft), step)
      assert.deepStrictEqual(
        errorsOf(small, Everyday, mine.draft, keys),
        errorsOf(fullEngine, Everyday, theirs.draft, keys),
        step
      )
    }
    assert.deepStrictEqual(small.reset(mine).draft, fullEngine.reset(theirs).draft)
  })

  it("and an edit that changes nothing keeps the state", () => {
    const root = small.describe(Everyday, "Test")
    const state = small.init(root)
    assert.strictEqual(small.change(root, state, "name", ""), state)
    assert.strictEqual(small.change(root, state, "maybe", ""), state)
  })
})

describe("a small form refuses, by the name of the part, a schema it can't read", () => {
  const text = smallEngine([])
  const cases = {
    number: [Schema.Finite, "number: OmegaForm.part.number"],
    "optional number": [Schema.NullOr(Schema.Finite), "number: OmegaForm.part.number"],
    choice: [Schema.Literals(["a", "b"]), "radio: OmegaForm.part.radio"],
    date: [Schema.DateFromString, "date: OmegaForm.part.date"],
    list: [Schema.Array(Schema.String), "rows: OmegaForm.part.rows"],
    union: [
      Schema.Union([Schema.TaggedStruct("A", { a: Schema.String }), Schema.TaggedStruct("B", { b: Schema.String })]),
      "unions: OmegaForm.part.unions"
    ],
    mix: [Schema.Union([Schema.String, Schema.Finite]), "unions: OmegaForm.part.unions"],
    record: [Schema.Record(Schema.String, Schema.String), "unions: OmegaForm.part.unions"],
    secret: [Schema.Redacted(Schema.String), "unions: OmegaForm.part.unions"]
  } as const
  for (const [name, [schema, part]] of Object.entries(cases)) {
    it(name, () => {
      const inside = Schema.Struct({ outer: Schema.Struct({ field: schema }) })
      assert.throws(() => text.describe(inside, "Test"), `OmegaForm Test: "outer.field" needs a part this form doesn't name: \`${part}`)
    })
  }
})
