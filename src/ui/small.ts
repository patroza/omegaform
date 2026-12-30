import { Option, Schema } from "effect"
import { Command, UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"
import { FormFocusInvalid } from "effect/ui/kit"
import type { DateParts } from "../core/date.ts"
import type { tagAt } from "../core/draft.ts"
import type { Engine } from "../core/engine.ts"
import type { ValidationIssue } from "../core/messages.ts"
import { type FieldMeta, isLeaf, type Node } from "../core/meta.ts"
import { textsFor } from "../core/options.ts"
import type { Path } from "../core/path.ts"
import { decoderFor, leaveField, type Session, sessionSchema, trySubmit, withEdit } from "../core/session.ts"
import type { Initial, RootDraft } from "../core/shape.ts"
import { type Knows, smallEngine } from "../core/small.ts"
import { type FormState, indexPath, isDirty, rejections, saved } from "../core/state.ts"
import { mergeTrans, resolveTrans, type Trans, type TransInput } from "../core/trans.ts"
import { type Classes, marked, replaceable } from "./classes.ts"
import type { errorsFor } from "./errors.ts"
import { controlAttrs, fieldReaderFor, guides, messagesByPath, RowsToAdd, type Shared, withAttrs } from "./field.ts"
import {
  Errors,
  fieldsIn,
  afterSave,
  type FocusErrors,
  type FocusRejected,
  type FocusRow,
  FocusSubmit,
  type FormParts,
  type FormProps,
  type Made,
  postedByDefault,
  Report,
  Root,
  type SaveWith,
  SubmitButton,
  summaryOf
} from "./form.ts"
import { detect } from "./inputs/detect.ts"
import type { Typed, Untyped } from "./input.ts"
import {
  type AnyOptions,
  type AnyRenderer,
  type ChoiceOptions,
  type Field,
  InputMessage,
  type NumberOptions,
  type NumberOptionsAt,
  type Usable,
  type Wrapper
} from "./renderer.ts"
import type { fieldPartFor } from "./field-part.ts"
import type { rowPartsFor } from "./rows.ts"
import type { statusFor } from "./status.ts"
import { LeavingKey } from "./unsaved.ts"

/** What the control of a part gets besides what every control does. */
type FieldExtras = Partial<Pick<Field<unknown>, "numeric" | "options" | "texts" | "dateLabels">>

/** What a part's control says about a value that isn't one yet. */
interface Pending {
  readonly value?: undefined
  readonly pendingText?: string | undefined
  readonly pendingParts?: DateParts | undefined
}

export interface GivenOptions extends NumberOptions {
  readonly options?: AnyOptions | undefined
}

/** What a control brings with it: a form that doesn't name the control doesn't load any of this. */
export interface PartOf {
  readonly knows?: Knows
  /** For a type the small form can't read by itself. */
  readonly engine?: Engine
  readonly extras?: (
    node: Node | undefined,
    given: GivenOptions,
    field: { readonly label: string; readonly value: unknown; readonly trans: Trans | undefined }
  ) => FieldExtras
  readonly pending?: (field: { readonly value: unknown }) => Pending | undefined
  /** The messages for what isn't a value yet. */
  readonly messages?: {
    readonly pendingNumber?: (text: string) => typeof InputMessage.Type
    readonly pendingTime?: (text: string) => typeof InputMessage.Type
    readonly pendingDate?: (parts: DateParts) => typeof InputMessage.Type
  }
}

type SmallInputs = Readonly<Record<string, AnyRenderer & PartOf>>

export interface ErrorsPart {
  readonly errors: <Name extends string, T, E, A, R>(
    name: Name,
    made: Made<Name, T, E, A, R>,
    classes: Classes
  ) => ReturnType<typeof errorsFor<Name, T, E, A, R>>
  readonly focus: typeof FocusErrors
  readonly focusRejected: typeof FocusRejected
}

export interface StatusPart {
  readonly status: typeof statusFor
}

type SmallSession = Session<ValidationIssue>
type SmallDecoder = ReturnType<typeof decoderFor<unknown, ValidationIssue>>

interface RowsEdit {
  readonly session: SmallSession
  readonly focus: ReturnType<typeof FocusRow.make> | undefined
  readonly removed: Shared["removed"]
}

export interface RowsPart {
  readonly rows: typeof rowPartsFor
  readonly engine: Engine
  readonly added: (root: Node, decoder: SmallDecoder, session: SmallSession, path: string) => RowsEdit | undefined
  readonly taken: (root: Node, decoder: SmallDecoder, session: SmallSession, path: string) => RowsEdit | undefined
}

export interface FieldsPart {
  readonly field: typeof fieldPartFor
}

export interface UnionsPart {
  readonly engine: Engine
  readonly tag: typeof tagAt
}

/** The parts besides the controls. A form has `Errors`, `Status`, `field`, `array` and `tag` when it names them. */
export interface SmallParts {
  readonly errors?: ErrorsPart
  readonly status?: StatusPart
  readonly fields?: FieldsPart
  readonly rows?: RowsPart
  readonly unions?: UnionsPart
}

export interface SmallSetup<P extends SmallParts> {
  readonly inputs: SmallInputs
  readonly parts: P
  readonly wrapper: Wrapper
  readonly classes: Classes
  readonly trans: TransInput | undefined
}

export interface SmallFormOptions<T, A, R> {
  readonly save?: SaveWith<T, A, R> | undefined
  readonly i18nNamespace?: string | undefined
}

/** The parts to attach to the markup of a small form: `field`, `array` and `tag` only with their parts. */
export type SmallFormParts<T, E, P extends SmallParts> =
  & Pick<FormParts<T, E>, "root" | "submit" | "reset" | "values" | "isDirty" | "isValid" | "submitted" | "saving">
  & (P extends { readonly fields: FieldsPart } ? Pick<FormParts<T, E>, "field"> : unknown)
  & (P extends { readonly rows: RowsPart } ? Pick<FormParts<T, E>, "array"> : unknown)
  & (P extends { readonly unions: UnionsPart } ? Pick<FormParts<T, E>, "tag"> : unknown)

export const SmallMessage = UiSchema.TaggedEnum({
  ChangedField: { path: Schema.String, value: Schema.Unknown },
  LeftField: { path: Schema.String },
  AddedRow: { path: Schema.String },
  RemovedRow: { path: Schema.String },
  SubmittedForm: {},
  ShownSaving: { value: Schema.Unknown },
  Saved: { result: Schema.Unknown },
  Refused: { errors: Errors },
  ClickedReset: {},
  DiscardedChanges: {}
})

const SmallModel = Schema.Struct({
  session: sessionSchema<ValidationIssue>(),
  saving: Schema.Boolean,
  /** What is being saved. A reset drops it: the answer is about a draft that is gone. */
  sent: Schema.UndefinedOr(Schema.declare((_): _ is FormState => true)),
  rejected: Errors,
  /** The last save was refused, even without errors to show. */
  refused: Schema.Boolean,
  removed: Schema.UndefinedOr(Schema.Struct({ path: Schema.String, row: Schema.Finite, left: Schema.Finite })),
  /** How often the form started again. */
  starts: Schema.Finite
})

const nobody = () => false

const FocusFirst = Command.make("OmegaForm.focusFirst", {}, () => afterSave(FormFocusInvalid.make({ ref: Root }).effect))

const engineOf = ({ inputs, parts }: SmallSetup<SmallParts>): Engine => {
  const controls = Object.values(inputs)
  return parts.unions?.engine
    ?? parts.rows?.engine
    ?? controls.find(({ engine }) => engine !== undefined)?.engine
    ?? smallEngine([...new Set(controls.flatMap(({ knows }) => knows ?? []))])
}

export const smallFormFor = <const Name extends string, T, E, A, R, P extends SmallParts>(
  name: Name,
  schema: Schema.Codec<T, E>,
  { i18nNamespace, save }: SmallFormOptions<T, A, R>,
  setup: SmallSetup<P>
) => {
  const { classes, parts } = setup
  const engine = engineOf(setup)
  const root = engine.describe(schema, name, setup.inputs)
  const decoder = decoderFor(engine.issuesFor(schema, root))
  const baseTrans = resolveTrans(setup.trans)
  const readField = fieldReaderFor(root, { i18nNamespace })
  const Events = UiSchema.TaggedEnum({ Submitted: { value: Schema.declare((_): _ is A => true) } })
  const share = (
    { rejected, removed, saving, session, starts }: typeof SmallModel.Type,
    collected: ReadonlyArray<typeof Report.Type>,
    { trans: override }: Pick<FormProps<E>, "trans">
  ): Shared => {
    const trans = mergeTrans(resolveTrans(override), baseTrans)
    const { draft } = session.state
    const fields = fieldsIn(session.state, collected)
    const whole = new Set(fields.map(({ path }) => path))
    const found = [
      ...session.shown.map((issue) => engine.format(issue, trans, !whole.has(issue.path))),
      ...rejections(session.state, rejected).map(({ key, message, params, path }) => ({
        path,
        message: (key === undefined ? undefined : trans?.(key, params)) ?? message
      }))
    ]
    const errors = engine.onControls?.(root, draft, fields, found) ?? found
    return {
      state: session.state,
      errors,
      messages: messagesByPath(errors),
      isValid: session.isValid,
      saving,
      isPosted: false,
      removed,
      trans,
      fields,
      summary: summaryOf(collected),
      start: starts,
      labels: {},
      isOut: nobody
    }
  }

  const props: Schema.Codec<Pick<FormProps<E>, "initial" | "trans" | "askBeforeLeaving">> = Schema.Struct({
    askBeforeLeaving: Schema.optional(Schema.Boolean),
    initial: Schema.optional(Schema.declare((_): _ is Initial<E> => true)),
    trans: Schema.optional(Schema.declare((_): _ is TransInput => true))
  })

  // SAFETY: `result` is what `save` succeeded with. Without `save`, `A` is `T`.
  const submitted = ({ result }: { readonly result: unknown }) => Events.Submitted({ value: result as A })

  const restarted = ({ session, starts }: typeof SmallModel.Type) => ({
    session: { state: engine.reset(session.state), shown: [], isValid: undefined },
    starts: starts + 1,
    sent: undefined,
    rejected: [],
    refused: false,
    removed: undefined
  })

  const Form = Html.component({
    name,
    props,
    model: SmallModel,
    message: SmallMessage,
    events: Events,
    shares: {
      value: ({ collected, model, props }): Shared => share(model, collected, props),
      receives: ["ChangedField", "LeftField", "AddedRow", "RemovedRow"],
      collects: { schema: Report }
    },
    reads: {
      leaving: {
        provider: LeavingKey,
        optional: true,
        report: ({ refused, saving, session }, { askBeforeLeaving = true }, id) => ({
          form: id("form"),
          dirty: askBeforeLeaving && isDirty(session.state),
          saving: askBeforeLeaving && saving,
          refused: askBeforeLeaving && refused
        }),
        onChange: () => SmallMessage.DiscardedChanges()
      }
    },
    restore: false
  }).make({
    init: ($) => ({
      session: { state: engine.init(root, $.props.initial), shown: [], isValid: undefined },
      saving: false,
      sent: undefined,
      rejected: [],
      refused: false,
      removed: undefined,
      starts: 0
    }),
    update: {
      ChangedField: ($, { path, value }) => {
        const { session } = $.model
        const index = indexPath(session.state.rowKeys, path)
        if (index === undefined) return $.model
        const isControl = fieldsIn(session.state, $.collected).some((field) => field.path === index)
        const state = engine.change(root, session.state, index, value)
        return $.evolve({ session: withEdit(decoder, session, state, index, isControl), removed: undefined })
      },
      LeftField: ($, { path }) => {
        const index = indexPath($.model.session.state.rowKeys, path)
        return index === undefined ? $.model : $.evolve({ session: leaveField(decoder, $.model.session, index) })
      },
      AddedRow: ($, { path }) => {
        const edit = parts.rows?.added(root, decoder, $.model.session, path)
        if (edit === undefined) return $.model
        const next = $.evolve({ session: edit.session, removed: edit.removed })
        return edit.focus === undefined ? next : next.run(edit.focus)
      },
      RemovedRow: ($, { path }) => {
        const edit = parts.rows?.taken(root, decoder, $.model.session, path)
        if (edit === undefined) return $.model
        const next = $.evolve({ session: edit.session, removed: edit.removed })
        return edit.focus === undefined ? next : next.run(edit.focus)
      },
      SubmittedForm: ($) => {
        if ($.model.saving) return $.model
        const { session, value } = trySubmit(decoder, $.model.session)
        const next = $.evolve({ session, removed: undefined })
        if (Option.isNone(value)) {
          // Without an error list people land on the first field with an error.
          return parts.errors === undefined
            ? next.run(FormFocusInvalid.make({ ref: Root }))
            : next.run(parts.errors.focus.make({ summary: summaryOf($.collected) }))
        }
        if (save === undefined) return next.emit(submitted({ result: value.value }))
        const sending = { session, saving: true, sent: session.state, rejected: [], refused: false, removed: undefined }
        return $.evolve(sending)
          .run(FocusSubmit.make().pipe(Command.map(() => SmallMessage.ShownSaving({ value: value.value }))))
      },
      // Saves only now, so even an immediate refusal finds the focus on the button.
      ShownSaving: ($, { value }) =>
        // SAFETY: only `SubmittedForm` sends this, with a decoded value, and only with a `save`.
        $.run(Command.match(save!(value as T), {
          onSuccess: (result) => SmallMessage.Saved({ result }),
          onFailure: ({ errors }) => SmallMessage.Refused({ errors })
        })),
      Saved: ($, { result }) => {
        const { sent, session } = $.model
        return $.evolve({
          saving: false,
          sent: undefined,
          session: sent === undefined ? session : { ...session, state: saved(session.state, sent) }
        }).emit(submitted({ result }))
      },
      Refused: ($, { errors }) => {
        const refused = $.model.sent !== undefined
        const rejected = refused ? errors : []
        const next = $.evolve({ saving: false, sent: undefined, rejected, refused })
        return parts.errors === undefined
          ? next.run(FocusFirst.make())
          : next.run(
              parts.errors.focusRejected.make({ summary: rejected.length > 0 ? summaryOf($.collected) : undefined })
            )
      },
      ClickedReset: ($) => $.evolve(restarted($.model)),
      DiscardedChanges: ($) => $.props.askBeforeLeaving === false ? $.model : $.evolve(restarted($.model))
    },
    parts: (p, model) => {
      const { saving, session } = model
      const { state } = session
      const { class: shared, ...mark } = marked(classes, "submit")
      const submit = p.part("button", (b) =>
        b.ref(SubmitButton).attrs({
          ...mark,
          type: "submit",
          "aria-disabled": saving ? "true" : undefined,
          "data-loading": saving ? "" : undefined
        }))
      const form = share(model, p.collected, p.props)
      const field = parts.fields?.field(p, form, readField, {
        changed: (path, value) => SmallMessage.ChangedField({ path, value }),
        left: (path) => SmallMessage.LeftField({ path })
      })
      const array = parts.rows?.rows(p, form, classes, {
        added: (path) => SmallMessage.AddedRow({ path }),
        removed: (path) => SmallMessage.RemovedRow({ path })
      }, form.summary ?? p.id("rows"))
      const tag = parts.unions && ((path = "") => {
        const index = indexPath(state.rowKeys, path)
        return index === undefined ? null : parts.unions?.tag(root, state.draft, index)
      })
      // SAFETY: `field`, `array` and `tag` are there when `P` has their parts, and the draft has the schema's shape.
      return {
        root: postedByDefault(
          p.part("form", (b) => b.ref(Root).attr("novalidate", "").on("submit", SmallMessage.SubmittedForm()))
        ),
        submit: replaceable(submit, shared),
        reset: p.part("button", (b) => b.attr("type", "button").on("click", SmallMessage.ClickedReset())),
        field,
        array,
        tag,
        values: engine.values(state.draft) as RootDraft<T, E>,
        isDirty: isDirty(state),
        isValid: session.isValid,
        submitted: state.submitted,
        saving
      } as SmallFormParts<T, E, P>
    }
  })
  return { Form, readField }
}

/** The form as its fields see it, whatever parts it names. */
export type MadeSmall<Name extends string, T, E, A, R> = ReturnType<
  typeof smallFormFor<Name, T, E, A, R, SmallParts>
>

const Extra = Schema.Record(Schema.String, Schema.UndefinedOr(Schema.String))
const Any = Schema.declare((_): _ is FieldExtras => true)

// Shared, so that a field without options, on every edit, compares the same object.
const noExtras: Required<FieldExtras> = {
  numeric: undefined,
  options: [],
  texts: textsFor("", undefined),
  dateLabels: { day: "Day", month: "Month", year: "Year" }
}

export const smallInputFor = <const Name extends string, T, E, A, R, Reg>(
  name: Name,
  { Form, readField }: MadeSmall<Name, T, E, A, R>,
  registry: Reg & SmallInputs,
  wrapper: Wrapper,
  classes: Classes
) => {
  const partFor = (kind: string, path: string) => {
    // SAFETY: `registry` is one of `SmallInputs`; only its names are lost with its own type.
    const found = (registry as SmallInputs)[kind]
    if (found === undefined) throw new Error(`OmegaForm ${name}: "${path}" needs an input this form doesn't name: "${kind}"`)
    return found
  }

  // Every edit renders every reader of the form: the field gets plain props, so only a changed one draws again.
  const Control = Html.component({
    name: `${name}Control`,
    props: Schema.Struct({
      path: Schema.String,
      /** The path given to `Input`, which may name a row by its key: where messages go. */
      target: Schema.String,
      kind: Schema.String,
      id: Schema.String,
      errorId: Schema.String,
      hintId: Schema.String,
      tipId: Schema.String,
      value: Schema.Unknown,
      start: Schema.Finite,
      label: Schema.String,
      required: Schema.Boolean,
      optional: Schema.UndefinedOr(Schema.String),
      hint: Schema.UndefinedOr(Schema.String),
      tip: Schema.UndefinedOr(Schema.String),
      errors: Schema.Array(Schema.String),
      saving: Schema.Boolean,
      guides: Schema.Boolean,
      attrs: Schema.UndefinedOr(Extra),
      meta: Schema.UndefinedOr(Schema.declare((_): _ is FieldMeta => true)),
      extras: Any
    }),
    model: Schema.Null,
    message: InputMessage
  }).make({
    init: () => null,
    update: {
      Changed: ($, { value }) => $.send(Form, SmallMessage.ChangedField({ path: $.props.target, value })),
      Cleared: ($) => $.send(Form, SmallMessage.ChangedField({ path: $.props.target, value: undefined })),
      Left: ($) => $.props.guides ? $.send(Form, SmallMessage.LeftField({ path: $.props.target })) : $.model
    },
    view: (h) => {
      const { attrs: extra, extras, guides: _, optional, target: __, ...field } = h.props
      const { errorId, errors, hint, hintId, id, label, path, required, saving, tip, tipId } = field
      const { messages, pending, render } = partFor(field.kind, path)
      const labelId = h.id("label")
      const own = controlAttrs(
        { invalid: errors.length > 0, required, hint: hint !== undefined, tip: tip !== undefined },
        { id, errorId, hintId, tipId },
        path
      )
      const attrs = withAttrs({ ...own, disabled: saving ? "" : undefined }, extra ?? {})
      const given: Omit<Field<unknown>, "pendingNumber" | "pendingTime" | "pendingDate"> = {
        ...noExtras,
        ...field,
        ...extras,
        pendingText: undefined,
        pendingParts: undefined,
        ...pending?.(field),
        ...messages,
        labelId,
        change: (value) => InputMessage.Changed({ value }),
        clear: () => InputMessage.Cleared(),
        blur: () => InputMessage.Left(),
        control: (builder) => builder.attrs(attrs),
        attrs,
        classes,
        wrap: (control, { labelBeside = false } = {}) =>
          wrapper(
            h,
            {
              id,
              labelId,
              label,
              labelBeside,
              optional: labelBeside ? undefined : optional,
              hint,
              hintId,
              tip,
              tipId,
              error: errors[0],
              errorId
            },
            // Without a key, a hint that takes the place of the error draws the control again, without the focus.
            labelBeside ? control : h.div.key("control").children(control)
          )
      }
      // SAFETY: `Usable` matched the renderer with the type of the field.
      return render(h, given as never)
    }
  })

  const Input = Html.component({
    name: `${name}Input`,
    props: Schema.Struct({
      path: Schema.String,
      kind: Schema.optional(Schema.String),
      label: Schema.optional(Schema.String),
      rowsToAdd: Schema.optional(RowsToAdd),
      required: Schema.optional(Schema.Boolean),
      validateOnBlur: Schema.optional(Schema.Boolean),
      hint: Schema.optional(Schema.String),
      tip: Schema.optional(Schema.String),
      attrs: Schema.optional(Extra),
      given: Schema.declare((_): _ is GivenOptions => true)
    }),
    model: Schema.Null,
    message: Schema.Never,
    reads: {
      form: {
        provider: Form,
        report: (_model, { label, path, rowsToAdd = "none" }, id) =>
          Report.Field({ path, label, rowsToAdd, id: id("control") })
      }
    }
  }).make({
    init: () => null,
    update: ($) => $.model,
    view: (h) => {
      const { attrs, given, hint, kind, path: target, tip, validateOnBlur, ...overrides } = h.props
      const { form } = h.reads
      const path = indexPath(form.state.rowKeys, target)
      // Its row is gone, and so will the field be on the next render.
      if (path === undefined) return View.text("")
      const { errors, label, node, required, value } = readField(form, path, overrides)
      const drawnAs = kind ?? detect(node)
      return Control(h, {
        props: {
          path,
          target,
          kind: drawnAs,
          id: h.id("control"),
          errorId: h.id("error"),
          hintId: h.id("hint"),
          tipId: h.id("tip"),
          value,
          start: form.start,
          label,
          required,
          optional: required ? undefined : form.trans?.("form.optional") ?? "optional",
          hint,
          tip,
          errors,
          saving: form.saving,
          guides: guides(path, validateOnBlur),
          attrs,
          meta: isLeaf(node) ? node : undefined,
          extras: partFor(drawnAs, path).extras?.(node, given, { label, value, trans: form.trans }) ?? noExtras
        }
      })
    }
  })

  type Options = (Untyped | Typed<string>) & GivenOptions

  const draw = <M>(h: Html.H<M>, path: string, { attrs, max, min, options, step, ...rest }: Options = {}) =>
    // Copied because an interface such as `AriaAttributes` isn't assignable to a record.
    Input(h, { key: path, props: { ...rest, path, attrs: attrs && { ...attrs }, given: { max, min, options, step } } })

  // Two overloads, as in `inputFor`.
  function typedInput<
    M,
    const P extends Path<E>,
    const K extends keyof Reg & string,
    const O extends AnyOptions = never
  >(
    h: Html.H<M>,
    path: P & Usable<E, P, Reg, K, O[number]["value"]>,
    options: Typed<K> & NumberOptionsAt<E, P> & ChoiceOptions<O>
  ): ReturnType<typeof draw<M>>
  function typedInput<M, const P extends Path<E>, const O extends AnyOptions = never>(
    h: Html.H<M>,
    path: P & Usable<E, P, Reg, never, O[number]["value"]>,
    options?: Untyped & NumberOptionsAt<E, P> & ChoiceOptions<O>
  ): ReturnType<typeof draw<M>>
  function typedInput<M>(h: Html.H<M>, path: string, options?: Options) {
    return draw(h, path, options)
  }
  return typedInput
}
