import { assert, it } from "@effect/vitest"
import { Redacted, Result, Schema } from "effect"
import * as Messages from "../../src/parts/Messages.ts"
import * as Server from "../../src/parts/Server.ts"

const Signup = Schema.Struct({
  email: Schema.NonEmptyString,
  password: Schema.RedactedFromValue(Schema.String.check(Schema.isMinLength(8))),
  news: Schema.Boolean,
  address: Schema.Struct({ city: Schema.String }),
  tags: Schema.Array(Schema.String)
})

const read = (post: string) => Server.read(Signup, new URLSearchParams(post), Messages.english)

it("reads the fields of the schema, also inside a struct", () => {
  const { result } = read("email=a%40example.com&password=long+enough&news=on&address.city=Rome")
  assert.isTrue(Result.isSuccess(result))
  if (Result.isFailure(result)) return
  const { password, ...rest } = result.success
  assert.strictEqual(Redacted.value(password), "long enough")
  assert.deepStrictEqual(rest, { email: "a@example.com", news: true, address: { city: "Rome" }, tags: [] })
})

it("ignores names that the schema doesn't have", () => {
  const { result } = read("email=a&password=long+enough&__proto__.admin=1&role=admin&tags.99999=x&address.zip=1")
  assert.isTrue(Result.isSuccess(result))
  if (Result.isFailure(result)) return
  assert.deepStrictEqual(Object.keys(result.success).sort(), ["address", "email", "news", "password", "tags"])
  assert.deepStrictEqual(result.success.tags, [])
  assert.isFalse("admin" in {})
})

it("never gives a secret back, whether the schema or the service refuses", () => {
  const short = read("email=&password=hunter2")
  assert.isTrue(Result.isFailure(short.result))
  if (Result.isSuccess(short.result)) return
  const { errors, values } = short.result.failure
  assert.deepStrictEqual(errors, [
    { path: "email", message: "Enter a value" },
    { path: "password", message: "Enter at least 8 characters" }
  ])
  assert.notInclude(JSON.stringify(values), "hunter2")

  const taken = read("email=a&password=hunter2hunter2").refuse([{ path: "email", message: "Taken" }])
  assert.notInclude(JSON.stringify(taken), "hunter2")
  assert.strictEqual(Server.toJson(taken), `{"errors":[{"path":"email","message":"Taken"}]}`)
})

it("says about a secret what its schema says", () => {
  const pin = Schema.RedactedFromValue(Schema.String.check(Schema.isMinLength(4, { message: "Four digits or more" })))
  const { result } = Server.read(Schema.Struct({ pin }), new URLSearchParams("pin=12"), Messages.english)
  assert.deepStrictEqual(Result.isFailure(result) && result.failure.errors, [
    { path: "pin", message: "Four digits or more" }
  ])
})

it("keeps the lines of a textarea as the page has them", () => {
  const { result } = Server.read(
    Schema.Struct({ note: Schema.String }),
    new URLSearchParams("note=one%0D%0Atwo"),
    Messages.english
  )
  assert.deepStrictEqual(Result.getOrThrow(result), { note: "one\ntwo" })
})
