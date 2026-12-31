/** The smallest form: it starts from a schema, takes edits, and checks on submit. Whatever else a page names adds itself. */
import { Equal, Result, Schema, type SchemaAST as AST } from "effect"
import { type Command, Component, UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"
import { FormFocusInvalid } from "effect/ui/kit"
import type * as Public from "../Form.ts"
import { type Check, checkFor, type Found } from "./check.ts"
import { emptyAgain, start, unclearIn, write } from "./draft.ts"
import { secretIn } from "./read.ts"

export interface Model {
  readonly draft: unknown
  /** What the form started from, or saved last. */
  readonly baseline: unknown
  readonly submitted: boolean
  /** Paths changed since the last submit. */
  readonly edited: ReadonlyArray<string>
  /** Paths whose errors show. */
  readonly shown: ReadonlyArray<string>
  /** Emptied fields that branches of a union say in different ways. */
  readonly unclear: ReadonlyArray<string>
  /** What the modules on the page keep, by name. */
  readonly more: Readonly<Record<string, unknown>>
}

/** What a step answers: the next state, and what to do then. */
export interface Next<R = never> {
  readonly model: Model
  readonly run?: ReadonlyArray<Command.Command<Message | Component.Noop, R>>
  readonly submitted?: { readonly value: unknown }
}

/** What a part of the page does to the form it is in. It comes with the message, so the form needn't know it. */
export type Step<V, R = never> = (model: Model, value: V, form: Spec) => Next<R>

/** A form as data. A `with…` function gives it back with one thing changed. */
export interface Spec {
  readonly name: string
  readonly ast: AST.AST
  readonly check: Check<unknown>
  readonly submit: Step<undefined>
  /** What is wrong and shows. */
  readonly found: (model: Model, form: Spec) => ReadonlyArray<Found>
  /** What it says about it. */
  readonly say: (found: Found, model: Model, form: Spec) => string | undefined
  readonly texts: (key: string, params?: Readonly<Record<string, unknown>>) => string | undefined
}

export const Message = UiSchema.TaggedEnum({
  Asked: { step: Schema.declare((_): _ is Step<never> => true), value: Schema.Unknown },
  SubmittedForm: {}
})
export type Message = typeof Message.Type

// SAFETY: the form hands the value back to the step it came with.
export const ask = <V, R>(step: Step<V, R>, value: V) => Message.Asked({ step: step as never, value })

export interface Shared {
  readonly model: Model
  readonly form: Spec
  readonly found: ReadonlyArray<Found>
}

export const FormKey = Component.sharedKey({
  name: "OmegaForm",
  // SAFETY: only the form makes the value, and nothing reads it from outside the page.
  schema: Schema.Any as Schema.Codec<Shared>,
  message: Message,
  receives: ["Asked"],
  reports: Schema.Any
})

const wrongIn = ({ check }: Spec, draft: unknown, paths: ReadonlyArray<string>): ReadonlyArray<Found> =>
  paths.length === 0
    ? []
    : Result.match(check(draft), { onSuccess: () => [], onFailure: (all) => all.filter(({ path }) => paths.includes(path)) })

const pathsOf = (found: ReadonlyArray<Found>) => [...new Set(found.map(({ path }) => path))]

/** After an edit. What was wrong and is right now stops showing; new errors wait for the next submit. */
export const changed = (form: Spec, model: Model, next: unknown, path: string): Model => {
  if (next === model.draft) return model
  const unclear = unclearIn(form.ast, next, [...new Set([...model.unclear, path])])
  const draft = emptyAgain(form.ast, next, unclear)
  return {
    ...model,
    draft,
    unclear,
    edited: [...new Set([...model.edited, path])],
    shown: pathsOf(wrongIn(form, draft, model.shown))
  }
}

export const change: Step<{ readonly path: string; readonly value: unknown }> = (model, { path, value }, form) => ({
  model: changed(form, model, write(form.ast, model.draft, path, value), path)
})

/** People left a control that is checked at once. */
export const leave: Step<string> = (model, path, form) => ({
  model: model.edited.includes(path)
    ? { ...model, shown: pathsOf(wrongIn(form, model.draft, [...model.shown, path])) }
    : model
})

export const Root = Html.ref("OmegaForm", "form")

/** The submit of a form that only checks its values. */
const submitted: Step<undefined> = (model, _, { check }) =>
  Result.match(check(model.draft), {
    onSuccess: (value): Next => ({ model: { ...model, submitted: true, shown: [], edited: [] }, submitted: { value } }),
    onFailure: (found): Next => ({
      model: { ...model, submitted: true, shown: pathsOf(found) },
      run: [FormFocusInvalid.make({ ref: Root })]
    })
  })

/** Until the code runs the browser submits the form itself, and its default, GET, writes the values in the address. */
const postedByDefault = <R>(part: View.Part<"form", [], R>) =>
  View.wrapPart(part, <B extends View.PartTarget<"form">>(element: B): ReturnType<B["attr"]> =>
    // SAFETY: a builder's `attr` returns the same builder. HTML ignores the case of a name.
    part(View.isElementBuilder(element) && Object.keys(element.elementAttrs).some((name) => name.toLowerCase() === "method")
      ? element
      : element.attr("method", "post") as B))

const component = (form: Spec) => {
  const Events = UiSchema.TaggedEnum({ Submitted: { value: Schema.Unknown } })
  return Html.component({
    name: form.name as "OmegaForm",
    props: Schema.Struct({ initial: Schema.optional(Schema.Unknown) }),
    model: Schema.Any as Schema.Codec<Model>,
    message: Message,
    events: Events,
    shares: {
      key: FormKey,
      schema: FormKey.sharesSchema,
      value: ({ model }): Shared => ({ model, form, found: form.found(model, form) }),
      receives: ["Asked"],
      collects: { schema: Schema.Any }
    },
    restore: false
  }).make({
    init: ($) => {
      const secret = secretIn(form.ast)
      if (secret !== undefined) throw new Error(`OmegaForm ${form.name}: "${secret}" is a secret. Add \`Form.withSecrets\``)
      const draft = start(form.ast, $.props.initial)
      return { draft, baseline: draft, submitted: false, edited: [], shown: [], unclear: [], more: {} }
    },
    update: ($, message) => {
      const { model, run = [], submitted } = message._tag === "Asked"
        ? message.step($.model, message.value as never, form)
        : form.submit($.model, undefined, form)
      const next = $.set(model).run(...run)
      return submitted === undefined ? next : next.emit(Events.Submitted(submitted))
    },
    parts: (p, model) => ({
      root: postedByDefault(p.part("form", (b) => b.ref(Root).attr("novalidate", "").on("submit", Message.SubmittedForm()))),
      /** For the parts of other modules. */
      part: p.part,
      model,
      values: model.draft,
      isDirty: !Equal.equals(model.draft, model.baseline),
      submitted: model.submitted,
      submit: p.part("button", (b) => b.attr("type", "submit"))
    })
  })
}

export const fromSpec = (form: Spec) => Object.assign(component(form), { form })

export type Form = ReturnType<typeof fromSpec>

// SAFETY: the types of step 1, over the small form.
export const make = <const Name extends string, T, E>(
  name: Name,
  schema: Schema.Codec<T, E>
): Public.Form<Name, T, E> & { readonly form: Spec } => madeOf(name, schema) as never

const madeOf = <T, E>(name: string, schema: Schema.Codec<T, E>): Form =>
  fromSpec({
    name,
    ast: schema.ast,
    check: checkFor(schema),
    submit: submitted,
    found: ({ draft, shown }, form) => wrongIn(form, draft, shown),
    say: () => undefined,
    texts: () => undefined
  })
