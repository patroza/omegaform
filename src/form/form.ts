import { Equal, Option, Schema } from "effect"
import { type Command, type Component, UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"

/** What every form keeps of its values. A reader may keep more. */
export interface Session {
  readonly state: {
    readonly draft: unknown
    /** The draft the form started from, or the last one saved. */
    readonly baseline: unknown
    readonly submitted: boolean
    /** Paths changed since the last submit. */
    readonly edited: ReadonlyArray<string>
  }
}

declare const closed: unique symbol

/** What a plug-in keeps, closed to everyone else: only its `slot` opens it. */
export interface Kept {
  readonly [closed]: true
}

export interface Model<S extends Session = Session> {
  readonly session: S
  /** How often the form started again. */
  readonly starts: number
  /** What the plug-ins keep, by name: see `slot`. */
  readonly more: Readonly<Record<string, Kept>>
}

/** Where a plug-in keeps its own state. `undefined` until it has any. */
export const slot = <V extends object>(name: string) => ({
  name,
  // SAFETY: only this slot writes under its name.
  of: ({ more }: Pick<Model, "more">): V | undefined => more[name] as never,
  put: <M extends Pick<Model, "more">>(model: M, value: V | undefined): M => {
    const { [name]: _, ...others } = model.more
    // SAFETY: `of` opens it again, as the same type.
    const kept: Kept | undefined = value as never
    return { ...model, more: kept === undefined ? others : { ...others, [name]: kept } }
  }
})

export interface Edit {
  readonly path: string
  readonly value: unknown
  /** People did it in a control, not the page with `write`. */
  readonly typed?: boolean | undefined
}

/** What a step may read besides the model. */
export interface Around<S extends Session, P, Rp> {
  readonly props: P
  /** What the fields and the summary on the page told the form. */
  readonly collected: ReadonlyArray<Rp>
  /** Starts again from `session`: every plug-in starts again too. */
  readonly again: (model: Model<S>, session: S) => Model<S>
}

/** What a step answers: the next model, and what to do then. */
export interface Next<S extends Session, R = never> {
  readonly model: Model<S>
  readonly run?: ReadonlyArray<Command.Command<Message | Component.Noop, R>>
  readonly submitted?: { readonly value: unknown }
}

/** A step of a plug-in. It travels in the message, so the core doesn't have to know it. */
export type Step<S extends Session, P, Rp, V, R = never> = (
  model: Model<S>,
  value: V,
  around: Around<S, P, Rp>
) => Next<S, R>

type Submit<S extends Session, P, Rp, R> = (model: Model<S>, around: Around<S, P, Rp>) => Next<S, R>

/** A command that only moves the focus. */
export type Focus = Command.Issued<Component.Noop, never, never, "Effect">

/** How a form reads its schema. */
export interface Reader<S extends Session, P, Rp> {
  readonly begin: (props: P) => S
  /** `undefined` when there is nothing at `path` any more, such as in a row that is gone. */
  readonly edit: (session: S, edit: Edit, around: Around<S, P, Rp>) => S | undefined
  readonly submit: (model: Model<S>) => { readonly session: S; readonly value: Option.Option<unknown> }
  /** How the model goes from the server's page to the browser. */
  readonly codec: Schema.Codec<Model<S>, unknown>
}

/** Where a feature takes part. Each seam is there for a feature of today. */
export interface Plugin<S extends Session, P, Rp, R = never> {
  readonly name: string
  /** What it keeps from the start. `before` is what it kept, when the form starts again. */
  readonly begin?: (props: P, before: Model<S>["more"] | undefined) => object | undefined
  /** After an edit. */
  readonly edited?: (model: Model<S>, before: Model<S>, edit: Edit, around: Around<S, P, Rp>) => Model<S>
  /** Around a submit: `next` checks the values, and answers `submitted` when they are right. */
  readonly submit?: <N>(next: Submit<S, P, Rp, N>) => Submit<S, P, Rp, N | R>
  /** What the form reads from above it, and tells it. */
  readonly reads?: Component.SharedReads
}

export const Message = UiSchema.TaggedEnum({
  ChangedField: { path: Schema.String, value: Schema.Unknown, typed: Schema.optional(Schema.Boolean) },
  Asked: { step: Schema.declare((_): _ is Step<Session, unknown, unknown, unknown> => true), value: Schema.Unknown },
  SubmittedForm: {}
})
export type Message = typeof Message.Type

/** The message that runs a step of a plug-in. */
export const asks = <S extends Session, P, Rp, V, R>(
  step: Step<S, P, Rp, V, R>,
  ...[value]: undefined extends V ? [value?: V] : [value: V]
) =>
  // SAFETY: the form that gets the message is the one of the step, and hands it back its own value.
  Message.Asked({ step: step as never, value })

export type Parts<P> = Component.PartsHelper<Message, P, Html.Elements>

export const isDirty = ({ session: { state } }: Pick<Model, "session">): boolean =>
  !Equal.equals(state.draft, state.baseline)

export const Root = Html.ref("OmegaForm", "form")

/** Until the code runs the browser submits the form itself, and its default, GET, writes the values in the address. */
const postedByDefault = <R>(part: View.Part<"form", [], R>) =>
  View.wrapPart(part, <B extends View.PartTarget<"form">>(element: B): ReturnType<B["attr"]> => {
    // HTML ignores the case of a name, so `METHOD` is a method too.
    const hasMethod = View.isElementBuilder(element)
      && Object.keys(element.elementAttrs).some((name) => name.toLowerCase() === "method")
    // SAFETY: a builder's `attr` returns the same builder.
    return part(hasMethod ? element : element.attr("method", "post") as B)
  })

/** The `<form>`. `left` is sent when the focus leaves a control. */
export const rootPart = (
  p: Pick<Parts<unknown>, "part">,
  left?: (event: { readonly within: boolean }) => Message
): View.Part<"form", []> =>
  postedByDefault(p.part("form", (b) => {
    const form = b.ref(Root).attr("novalidate", "").on("submit", Message.SubmittedForm())
    return left === undefined ? form : form.on("focusout", left)
  }))

export interface Submitted<A> {
  readonly _tag: "Submitted"
  readonly value: A
}

export type FormComponent<Name extends string, P, Ps, A, R, Shares, Rp> = Component.Headless<
  P,
  Submitted<A>,
  Ps,
  R,
  Extract<Message, { readonly _tag: "ChangedField" | "Asked" }>,
  Component.Shared<Name>,
  Shares,
  Rp
>

export interface Outfit<Name extends string, S extends Session, P, Rp, Reads, Shares, Ps, R> {
  readonly name: Name
  readonly props: Schema.Codec<P>
  /** What the components inside tell the form. `Schema.Never` for nothing. */
  readonly reports: Schema.Codec<Rp>
  readonly reader: Reader<S, P, Rp>
  readonly plugins: ReadonlyArray<Plugin<S, P, Rp, R>>
  /** Where the focus goes when something is wrong. */
  readonly focus: (collected: ReadonlyArray<Rp>) => Focus
  readonly changed?: ((props: P, previous: P) => Message | undefined) | undefined
  /** What the components inside read. */
  readonly share: (model: Model<S>, around: Pick<Around<S, P, Rp>, "collected" | "props">, reads: Reads) => Shares
  readonly parts: (p: Parts<P>, shared: Shares, model: Model<S>) => Ps
}

type AnyReads = {
  readonly any: { readonly provider: Component.SharedKey<string, unknown>; readonly optional: true }
}

/** The one form component: the values, the update loop and the seams. It knows no plug-in and no reader. */
export const formWith = <const Name extends string, S extends Session, P extends object, Rp, Reads, Shares, Ps, A, R>(
  given: Outfit<Name, S, P, Rp, Reads, Shares, Ps, R>
): FormComponent<Name, P, Ps, A, R, Shares, Rp> => {
  // SAFETY: the component only hands these values from one function of `given` to another, whatever their types are.
  const outfit: Outfit<Name, Session, object, unknown, unknown, unknown, object, never> = given as never
  const { changed, focus, parts, plugins, props, reader, reports, share } = outfit
  type Seen = Around<Session, object, unknown>

  const more = ({ props }: Pick<Seen, "props">, before?: Model["more"]): Model["more"] =>
    Object.fromEntries(plugins.flatMap(({ begin, name }) => {
      // SAFETY: it goes under the name of the plug-in, where only its slot opens it.
      const kept: Kept | undefined = begin?.(props, before) as never
      return kept === undefined ? [] : [[name, kept]]
    }))

  const seen = ({ collected, props }: Pick<Seen, "collected" | "props">): Seen => ({
    collected,
    props,
    again: (model, session) => ({ session, starts: model.starts + 1, more: more({ props }, model.more) })
  })

  const check: Submit<Session, object, unknown, never> = (model, { collected }) => {
    const { session, value } = reader.submit(model)
    const next = { ...model, session }
    return Option.isNone(value)
      ? { model: next, run: [focus(collected)] }
      : { model: next, submitted: { value: value.value } }
  }
  const submit = plugins.reduce((next, plugin) => plugin.submit?.(next) ?? next, check)

  // SAFETY: only `share` looks at what is read, and it knows the names. Without a plug-in that reads, there are none.
  const reads: AnyReads = Object.fromEntries(plugins.flatMap(({ reads = {} }) => Object.entries(reads))) as never

  const Events = UiSchema.TaggedEnum({ Submitted: { value: Schema.Unknown } })

  type Current = Component.Step<Model, Message, typeof Events.Type>
  const answer = ($: Current, { model, run = [], submitted }: Next<Session>) => {
    const next = $.set(model).run(...run)
    return submitted === undefined ? next : next.emit(Events.Submitted(submitted))
  }

  const Form = Html.component({
    name: outfit.name,
    props,
    model: reader.codec,
    message: Message,
    events: Events,
    shares: {
      value: ({ collected, model, props, reads }) => share(model, { collected, props }, reads),
      receives: ["ChangedField", "Asked"],
      collects: { schema: reports }
    },
    reads,
    restore: false
  }).make({
    onPropsChange: changed,
    init: ($) => ({ session: reader.begin($.props), starts: 0, more: more($) }),
    update: {
      ChangedField: ($, edit) => {
        const around = seen($)
        const session = reader.edit($.model.session, edit, around)
        if (session === undefined) return $.model
        return plugins.reduce(
          (model, plugin) => plugin.edited?.(model, $.model, edit, around) ?? model,
          { ...$.model, session }
        )
      },
      Asked: ($, { step, value }) => answer($, step($.model, value, seen($))),
      SubmittedForm: ($) => answer($, submit($.model, seen($)))
    },
    parts: (p, model) => parts(p, share(model, p, p.reads), model)
  })
  // SAFETY: what the component is once `given` has its types back.
  return Form as never
}
