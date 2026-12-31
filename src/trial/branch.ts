/** Which branch of a union the form is on. Another one keeps the fields it can hold, and starts the rest again. */
import { Predicate, SchemaAST as AST } from "effect"
import { child, get, has, parentOf, remove, set } from "../core/path.ts"
import { fill, fresh, isDate, isDay, structOf, write } from "./draft.ts"
import { changed, type Step } from "./form.ts"
import { callWith, type Draw } from "./input.ts"
import { isPending } from "./pending.ts"
import { endOf, fieldsOf, kindAt, kindOf, rowIn, structsFor, tagsOf, valuesOf } from "./read.ts"

/** Whether the whole of `value` fits the schema. The fields it lacks don't count. */
const holds = (ast: AST.AST, value: unknown): boolean => {
  const kind = kindOf(ast)
  const { leaves, list, nothing, structs } = kind
  if (value === null || value === undefined) return nothing.includes(value)
  if (structs.length > 0 && Predicate.isObject(value) && !isPending(value)) {
    return structsFor(kind, value).some((struct) =>
      Object.entries(value).every(([name, field]) => {
        const type = fieldsOf(struct).get(name)
        return type === undefined || holds(type, field)
      }))
  }
  if (list !== undefined && Array.isArray(value)) {
    return value.every((row: unknown, index) => {
      const type = rowIn(list, index)
      return type !== undefined && (row === undefined || holds(type, row))
    })
  }
  const options = valuesOf(kind)
  if (options.length > 0) return options.some((option) => option === value)
  return leaves.some((leaf) => {
    const end = endOf(leaf)
    if (AST.isNumber(end)) return Predicate.isNumber(value) || isPending(value)
    if (AST.isBoolean(end)) return Predicate.isBoolean(value)
    if (!AST.isString(end)) return !isPending(value)
    return Predicate.isString(value) && (!leaf.some(isDate) || (isDay(value) && !Number.isNaN(Date.parse(value))))
  })
}

const refit = (struct: AST.Objects, value: unknown): unknown =>
  [...fieldsOf(struct)].reduce((made: unknown, [name, type]) => {
    if (!has(value, name)) return made
    const before = get(value, name)
    const inner = Predicate.isObject(before) ? structOf(kindOf(type), before) : undefined
    const next = inner !== undefined ? refit(inner, before) : holds(type, before) ? before : fresh(type)
    return typeof next === "symbol" ? remove(made, name) : set(made, name, next)
  }, value)

/** Writes the `_tag` at `path`, and refits the union around it. */
export const writeBranch = (ast: AST.AST, before: unknown, path: string, value: unknown): unknown => {
  const union = parentOf(path)
  const kind = kindAt(ast, union, before)
  const isNothing = value === undefined || value === null
  // No branch, in a union that can do without one.
  if (isNothing && kind?.isUnion === true && (kind.optional || kind.nothing.length > 0)) return write(ast, before, union, undefined)
  const draft = write(ast, before, path, value)
  const struct = kind && structOf(kind, get(draft, union))
  return draft === before || struct === undefined
    ? draft
    : write(ast, draft, union, fill(struct, refit(struct, get(draft, union))))
}

const toBranch: Step<{ readonly path: string; readonly value: unknown }> = (model, { path, value }, form) => ({
  model: changed(form, model, writeBranch(form.ast, model.draft, path, value), parentOf(path))
})

const drawBranch: Draw = (h, { ask, control, form, model, path, value, wrap }) => {
  const at = child(path, "_tag")
  const tags = [...new Set(kindAt(form.ast, path, model.draft)?.structs.flatMap(tagsOf))]
  const held = get(value, "_tag")
  return wrap(control(h.select.attr("data-omega-form", "input")).attr("name", at)
    .value(String(held ?? ""))
    .on("input", ({ value }) => ask(toBranch, { path: at, value: tags.find((tag) => String(tag) === value) }))
    .children(
      h.option.attr("value", "").children(""),
      tags.map((tag) => h.option.key(String(tag)).attr("value", String(tag)).children(String(tag)))
    ))
}

/* @__NO_SIDE_EFFECTS__ */
export const branch = (...args: ReadonlyArray<unknown>): unknown => callWith(drawBranch, args)
