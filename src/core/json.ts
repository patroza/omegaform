import { Option, Predicate, type Schema } from "effect"

const special = (kind: "undefined" | "bigint" | "date", text = "") => ({ "~": kind, text })

const isPlain = (value: unknown): value is Readonly<Record<string, unknown>> => {
  if (!Predicate.isObject(value) || "~" in value) return false
  const prototype: unknown = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

const isWhole = <A>(values: ReadonlyArray<A | undefined>): values is ReadonlyArray<A> => !values.includes(undefined)

const said = (value: unknown): Schema.Json | undefined => {
  if (value === null || Predicate.isString(value) || Predicate.isBoolean(value)) return value
  if (Predicate.isNumber(value)) return Number.isFinite(value) ? value : undefined
  // `null` and a missing key mean something else in a draft.
  if (value === undefined) return special("undefined")
  if (Predicate.isBigInt(value)) return special("bigint", String(value))
  if (Predicate.isDate(value)) return Number.isNaN(value.getTime()) ? undefined : special("date", value.toISOString())
  if (Array.isArray(value)) {
    const rows = Array.from(value, said)
    return isWhole(rows) ? rows : undefined
  }
  if (!isPlain(value)) return undefined
  const fields = Object.values(value).map(said)
  return isWhole(fields)
    ? Object.fromEntries(Object.keys(value).map((key, index) => [key, fields[index] ?? null]))
    : undefined
}

/** A value of a draft as JSON, or none for one JSON can't say, such as a file. */
export const toJson = (value: unknown): Option.Option<Schema.Json> => {
  const json = said(value)
  return json === undefined ? Option.none() : Option.some(json)
}

export const fromJson = (json: unknown): unknown => {
  if (Array.isArray(json)) return json.map(fromJson)
  if (!Predicate.isObject(json)) return json
  if ("~" in json && "text" in json) {
    if (json["~"] === "bigint") return BigInt(String(json.text))
    return json["~"] === "date" ? new Date(String(json.text)) : undefined
  }
  return Object.fromEntries(Object.entries(json).map(([key, value]) => [key, fromJson(value)]))
}
