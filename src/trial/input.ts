/** What every input shares: its field, the label, hint, error and tip around its control, and the three calls. */
import { Predicate, Schema, SchemaAST as AST } from "effect"
import * as Pipeable from "effect/Pipeable"
import type { View as UiView } from "effect/ui"
import type * as Public from "../Input.ts"
import { Html } from "effect/ui/html"
import { get, isIndex, segments } from "../core/path.ts"
import { ask, change, FormKey, leave, type Message, type Shared, type Step } from "./form.ts"
import { isDate } from "./draft.ts"
import { endOf, isRequired, type Kind, kindOf, noteOf, placesAt } from "./read.ts"

type Attrs = Readonly<Record<string, string | undefined>>

export interface Options {
  readonly label?: string
  readonly hint?: string
  readonly tip?: string
  readonly required?: boolean
  readonly validateOnBlur?: boolean
  readonly attrs?: Attrs
}

export interface Field extends Pick<Shared, "form" | "model"> {
  readonly path: string
  readonly kind: Kind | undefined
  readonly value: unknown
  readonly label: string
  readonly attrs: Attrs
  readonly options: Options
  readonly change: (value: unknown) => Message
  readonly ask: typeof ask
  readonly blur: () => Message
  /** The control of the field, with everything that ties it to its label, hint and error. */
  readonly control: <B extends { readonly attrs: (attrs: Attrs) => B }>(builder: B) => B
  /** The label, hint, error and tip around it. */
  readonly wrap: (control: UiView.Content<Message>) => UiView.Content<Message>
}

type H = Html.H<Message>

/** Draws the control of a field. */
export type Draw = (h: H, field: Field) => UiView.Content<Message>

/** `firstName` becomes `First name`. */
const readable = (name: string): string =>
  name.replace(/([A-Z])/g, " $1").trim().toLowerCase().replace(/^./, (first) => first.toUpperCase())

const reserved = new Set(["id", "name", "value"])

const Control = Html.component({
  name: "OmegaFormControl",
  props: Schema.Struct({
    path: Schema.String,
    draw: Schema.declare((_): _ is Draw => true),
    options: Schema.declare((_): _ is Options => true)
  }),
  model: Schema.Null,
  message: Schema.declare((_): _ is Message => true),
  reads: {
    form: { provider: FormKey, report: (_model, { options, path }, id) => ({ path, label: options.label, id: id("control") }) }
  }
}).make({
  init: () => null,
  // SAFETY: a control only asks, it never submits.
  update: ($, message) => $.send(FormKey, message as never),
  view: (h) => {
    const { draw, options, path } = h.props
    const { form, found, model } = h.reads.form
    const [place] = placesAt(form.ast, path, model.draft)
    const kind = place && kindOf(place)
    const names = segments(path).filter((key) => !isIndex(key))
    const required = options.required ?? (place !== undefined && isRequired(place))
    const label = options.label
      ?? form.texts(`general.fields.${names.join(".")}`)
      ?? noteOf(kind?.steps ?? [], "title")
      ?? readable((names.length > 1 ? names.filter((name) => name !== "_tag") : names).at(-1) ?? "")
    const issue = found.find((one) => one.path === path)
    const id = h.id("control")
    const { "aria-describedby": more, ...given } = Object.fromEntries(
      Object.entries(options.attrs ?? {}).map(([name, value]) => [name.toLowerCase(), value])
        .filter(([name = ""]) => !reserved.has(name))
    )
    const around = [["hint", options.hint], ["error", issue && (form.say(issue, model, form) ?? "")], ["tip", options.tip]] as const
    const [hint, error, tip] = around.map(([part, text]) =>
      text === undefined && part !== "error"
        ? null
        : h.p.attrs({ id: `${id}-${part}`, "data-omega-form": part }).children(text ?? ""))
    const ids = [...around.flatMap(([part, text]) => text === undefined ? [] : [`${id}-${part}`]), more ?? []].flat()
    const attrs = {
      id,
      name: path,
      "aria-required": required ? "true" : undefined,
      "aria-invalid": issue === undefined ? undefined : "true",
      "aria-describedby": ids.join(" ") || undefined,
      ...given
    }
    return draw(h, {
      form,
      model,
      path,
      kind,
      label,
      options,
      value: get(model.draft, path),
      attrs,
      change: (value) => ask(change, { path, value }),
      ask,
      blur: () => ask(options.validateOnBlur === true ? leave : stay, path),
      control: (builder) => builder.attrs(attrs),
      wrap: (control) =>
        h.div.attr("data-omega-form", "field").children(
          h.label.attrs({ for: id, "data-omega-form": "label" })
            .children(label, required ? null : ` (${form.texts("form.optional") ?? "optional"})`),
          hint,
          h.div.key("control").children(control),
          error,
          tip
        )
    })
  }
})

const stay: Step<string> = (model) => ({ model })

/** One input: `text(form, "name")`, `text(form)("name")` or `text("name")(form)`. */
type Runs = (...args: ReadonlyArray<unknown>) => unknown

const over = (defaults: Options = {}, given: Options = {}): Options => ({
  ...defaults,
  ...given,
  attrs: { ...defaults.attrs, ...given.attrs }
})

export const callWith = (draw: Draw, args: ReadonlyArray<unknown>): never => {
  // SAFETY: the types of `Input` say what comes at each place, and what comes back.
  const [first, second, third] = args as ReadonlyArray<never>
  const drawn = (path: string, options: Options = {}) => Control(Html.tags as never, { key: path, props: { path, draw, options } })
  if (Predicate.isString(first)) return (() => drawn(first, second)) as never
  if (Predicate.isString(second)) return drawn(second, third) as never
  return Object.assign((path: string, options?: Options) => drawn(path, over(second, options)), Pipeable.Prototype) as never
}

const typing = { autocapitalize: "none", autocorrect: "off", spellcheck: "false" }

/** Whether the schema has plain text there. A date written as text needs the input that knows its days. */
const isText = (kind: Kind | undefined) =>
  kind === undefined || kind.leaves.some((leaf) => AST.isString(endOf(leaf)) && !leaf.some(isDate))

const drawText = (type: string, own: Attrs): Draw => (h, field) => {
  const { change, form, kind, path, value } = field
  if (!isText(kind)) throw new Error(`OmegaForm ${form.name}: "${path}" isn't plain text. Use the input for its type, such as Input.date`)
  return field.wrap(
    field.control(h.input.attrs({ type, "data-omega-form": "input", ...own }))
      .value(Predicate.isString(value) ? value : "")
      // An emptied text says nothing, also where a branch of a union has `""` as a choice.
      .on("input", ({ value }) => change(value === "" ? undefined : value))
      .on("blur", field.blur())
  )
}

const plain = drawText("text", typing)

/* @__NO_SIDE_EFFECTS__ */
export const text: Public.Input<string> = (...args: ReadonlyArray<unknown>) => callWith(plain, args)

const mail = drawText("email", { ...typing, autocomplete: "email" })

/* @__NO_SIDE_EFFECTS__ */
export const email: Public.Input<string> = (...args: ReadonlyArray<unknown>) => callWith(mail, args)

/** An input of your own, which edits a `V`: the encoded value of the field. */
/* @__NO_SIDE_EFFECTS__ */
export function make<V>(draw: (h: H, field: Omit<Field, "value"> & { readonly value: V | undefined }) => UiView.Content<Message>): Public.Input<V> {
  return (...args: ReadonlyArray<unknown>) => callWith(draw as Draw, args)
}

const extended = (self: Runs, defaults: Options) =>
  Object.assign((...args: ReadonlyArray<unknown>) => {
    // The options come last: after a path, after a form, or after both.
    const at = Predicate.isString(args[1]) ? 2 : 1
    return self(...args.slice(0, at), over(defaults, args[at] as Options))
  }, Pipeable.Prototype)

/** The same input with other defaults, for any form or for one. */
/* @__NO_SIDE_EFFECTS__ */
export const withDefaults: typeof Public.withDefaults = (...args: ReadonlyArray<unknown>): never => {
  const [first, second] = args as ReadonlyArray<never>
  return (args.length === 2 ? extended(first!, second!) : (self: Runs) => extended(self, first!)) as never
}
