import { Array as Arr, Console, Effect, Option, Predicate, Result, Schema } from "effect"
import { Command, Component, Renderer, UiSchema, View } from "effect/ui"
import { FormFocusInvalid } from "effect/ui/kit"
import { tagAt, withoutPending } from "../core/draft.ts"
import { describe, lookup, type Node as MetaNode } from "../core/meta.ts"
import { leavesOut } from "../core/outline.ts"
import type { Posted } from "../core/posted.ts"
import { type At, contains, nameOf, type Path, segments } from "../core/path.ts"
import {
  addRowTo,
  addStructTo,
  changeField,
  clearSession,
  decoderFor,
  followSession,
  leaveField,
  removeRowFrom,
  resetSession,
  type Session,
  startSession,
  travelling,
  trySubmit
} from "../core/session.ts"
import type { Holds, Initial, Listed, RootDraft, Tagged, TagOf } from "../core/shape.ts"
import {
  type FormState,
  indexPath,
  isBaseline,
  isStart,
  rejections,
  rowPath,
  rows,
  saved,
  unfilled
} from "../core/state.ts"
import { isErrorKey, mergeTrans, resolveTrans, type Trans, type TransInput } from "../core/trans.ts"
import {
  errorsOnPage,
  type Filled,
  isKept,
  keepOnly,
  onPage,
  type UnfilledRows,
  withoutUnfilled
} from "../core/unfilled.ts"
import { formatIssue, issuesFor, type ValidationIssue } from "../core/validate.ts"
import { followWith, isWaiting } from "../form/follow.ts"
import {
  asks,
  type FormComponent,
  formWith,
  isDirty,
  Message,
  type Model,
  type Plugin,
  type Reader,
  Root,
  rootPart,
  slot,
  type Step
} from "../form/form.ts"
import { leavingWith } from "../form/leaving.ts"
import {
  afterSave,
  FocusSubmit,
  isSaving,
  rejectedIn,
  refusedBefore,
  savingWith,
  submitPart,
  withoutRejections
} from "../form/saving.ts"
import { type Classes, marked, replaceable } from "./classes.ts"
import { fieldReaderFor, messagesByPath, type Removed, RowsToAdd, type Shared, type Texts } from "./field.ts"
import { type FieldPart, fieldPartFor } from "./field-part.ts"
import { focusInvalidList, focusRow, type ListParts, rowPartsFor, RowTarget } from "./rows.ts"

const Errors = Schema.Array(Schema.Struct({
  path: Schema.String,
  /** What people read, unless `trans` has a text for `key`. */
  message: Schema.String,
  /** Looked up in `trans`, for a form in several languages, such as `signup.errors.taken`. */
  key: Schema.optionalKey(Schema.String.pipe(Schema.refine(isErrorKey))),
  /** The values the translation puts in its text. */
  params: Schema.optionalKey(Schema.Record(Schema.String, Schema.Union([Schema.String, Schema.Finite])))
}))

/**
 * The error `save` fails with when the server rejects the values. An error with a field path is shown on that field
 * until the field or an enclosing list or struct changes. For example, adding a row to a list hides the errors in all
 * its rows. An empty path applies to the whole form and appears only in `Errors`.
 *
 * @example
 * ```ts
 * new OmegaForm.Rejected({
 *   errors: [
 *     { path: "", message: "Your account was not created" },
 *     { path: "people.0.email", message: "This address already has an account", key: "signup.errors.taken" }
 *   ]
 * })
 * ```
 */
export class Rejected extends Schema.TaggedError<Rejected, { readonly brand: unique symbol }>()("OmegaForm.Rejected", {
  errors: Errors
}) {}

export type SaveWith<T, A, R> = (value: T) => Command.Unmatched<A, Rejected, R, "Effect">

export interface TagPart<E> {
  (...root: [TagOf<NonNullable<E>>] extends [never] ? [never] : []): TagOf<NonNullable<E>> | null
  <const P extends Path<E>>(path: P & Tagged<E, P>): TagOf<NonNullable<At<E, P>>> | null
}

export type FormProps<E> = {
  /**
   * The starting values, encoded. Any field may be omitted. Changing `initial` alone has no effect, unless `make` got
   * `followInitial`. To show another record, change the `key` of `Form`.
   */
  readonly initial?: Initial<E> | undefined
  /**
   * The form as the browser posted it, from `OmegaForm.read`: it draws what people typed, with the errors. It takes the
   * place of `initial`.
   */
  readonly from?: Posted | undefined
  /** The messages of this form. They go over the `trans` of `init` and `extend`, one message at a time. */
  readonly trans?: TransInput | undefined
  /**
   * `false` for a form with nothing to lose, such as a search: a `Leaving` above it doesn't ask for its changes, and
   * discarding leaves it alone.
   */
  readonly askBeforeLeaving?: boolean | undefined
}

/** `true`, or also what `save` answered, as the new `initial`. `undefined` when the answer doesn't have it. */
export type FollowInitial<T, E, A> = boolean | ((result: A, sent: T) => Initial<E> | undefined)
/** Parts are functions that take one of your elements and return it wired up: `submit(h.button).children("Save")`. */
export type FormParts<T, E> = {
  /**
   * The `<form>`, required: `root(h.form)`. Without it nothing submits. It gets `method="post"`, unless you set another
   * one: until the page's code has loaded, a GET would write the values in the address.
   */
  readonly root: View.Part<"form", []>
  /**
   * The submit button. While saving, it gets `aria-disabled` and `data-loading`, and presses are ignored. Never add
   * `disabled`: the button keeps focus while saving, and people submit to see what to fix.
   */
  readonly submit: ReturnType<typeof replaceable<"button", never>>
  /**
   * A button that resets to `initial` or the last saved values, or to the schema defaults after `clear`. Most forms are
   * better without it: people press it by mistake and lose their input.
   */
  readonly reset: View.Part<"button", []>
  /** A button that resets to the schema defaults, ignoring `initial`. For example, "Start a new ticket" on a copy. */
  readonly clear: View.Part<"button", []>
  /**
   * The parts of one text field, for markup that `Input` can't provide. You render the label and errors yourself.
   * Prefer `Input`: `Errors` can't link to a field rendered with this.
   *
   * @example
   * ```ts
   * const name = field("name")
   *
   * h.label.attr("for", name.id).children(name.label),
   * name.input(h.input),
   * h.p.attr("id", name.errorId).children(name.errors[0] ?? "")
   * ```
   */
  readonly field: <const P extends Path<E>>(
    path: P & Holds<E, P, string>,
    options?: { readonly validateOnBlur?: boolean | undefined }
  ) => FieldPart
  /**
   * The current branch of a union: `{ _tag: "Cat" }`, or `null` before a choice is made and when the union itself is
   * `null`. It holds only the `_tag`: the fields are in `values`. When the form itself is a union, call it without a
   * path.
   *
   * @example
   * ```ts
   * Match.value(tag("pet")).pipe(
   *   Match.tag("Cat", () => OwnerForm.Input(h, "pet.lives")),
   *   Match.tag("Dog", () => OwnerForm.Input(h, "pet.breed")),
   *   Match.when(null, () => null),
   *   Match.exhaustive
   * )
   * ```
   */
  readonly tag: TagPart<E>
  /**
   * The rows of a list, with buttons to add and remove them. In forms with rows, also render `Status` so removed rows
   * are announced.
   *
   * @example
   * ```ts
   * const people = array("people")
   *
   * people.rows.map((person) =>
   *   person.root(h.fieldset).children(
   *     person.title(h.legend).children(`Person ${person.index + 1}`),
   *     TeamForm.Input(h, `${person.path}.name`),
   *     person.remove(h.button).children("Remove")
   *   )
   * ),
   * people.error(h.p),
   * people.add(h.button).children("Add another person")
   * ```
   */
  readonly array: <const P extends Path<E>>(path: P & Listed<E, P>) => ListParts<`${P}.${number}`>
  /**
   * The current form values, encoded and not validated. Any field may be missing, and a partially typed number, such as
   * `-`, is an object. The decoded value goes to `save`, or to `Submitted` in a form without `save`.
   */
  readonly values: RootDraft<T, E>
  /** Whether anything has changed since `initial`, the last save or `clear`. */
  readonly isDirty: boolean
  /** `undefined` until the current values are validated. Don't disable the submit button with it. */
  readonly isValid: boolean | undefined
  /** Whether a submission was attempted, even if unsuccessful. */
  readonly submitted: boolean
  readonly saving: boolean
}
export const Report = UiSchema.TaggedEnum({
  Field: {
    path: Schema.String,
    label: Schema.UndefinedOr(Schema.String),
    rowsToAdd: RowsToAdd,
    id: Schema.String
  },
  Summary: { id: Schema.String },
  Generated: {
    pick: Schema.UndefinedOr(Schema.Array(Schema.String)),
    omit: Schema.UndefinedOr(Schema.Array(Schema.String)),
    labels: Schema.Record(Schema.String, Schema.UndefinedOr(Schema.String))
  }
})

type Report = typeof Report.Type

const summaryOf = (collected: ReadonlyArray<Report>) =>
  collected.find(Report.is("Summary"))?.id

const fieldsIn = ({ rowKeys }: FormState, collected: ReadonlyArray<Report>) =>
  collected.filter(Report.is("Field")).flatMap((report) => {
    const path = indexPath(rowKeys, report.path)
    return path === undefined ? [] : [{ ...report, path }]
  })

const generatedIn = (collected: ReadonlyArray<Report>) => collected.filter(Report.is("Generated"))

const isOutIn = (collected: ReadonlyArray<Report>) => {
  const generated = generatedIn(collected)
  return (name: string, node: MetaNode) =>
    generated.length > 0 && generated.every((selection) => leavesOut(selection)(name, node))
}

const mayLeaveOut = (collected: ReadonlyArray<Report>) => {
  const generated = generatedIn(collected)
  return generated.length > 0 && generated.every(({ omit = [], pick }) => pick !== undefined || omit.length > 0)
}
const opening = (root: Element) =>
  "getAnimations" in root && "CSSAnimation" in globalThis
    ? root.getAnimations({ subtree: true }).flatMap((animation) =>
        animation instanceof CSSAnimation
        && animation.animationName === "omega-form-open"
        && animation.playState !== "finished"
          ? [animation.finished]
          : []
      )
    : []

const focusSummary = (form: HTMLFormElement, id: string): Effect.Effect<void> => {
  // No DOM in a test host.
  if (!("getRootNode" in form)) return Effect.void
  // SAFETY: the form is on the page, so its root is the document or a shadow root.
  const page = form.getRootNode() as Document | ShadowRoot
  const target = page.getElementById(id)
  if (target === null) return Effect.void
  const animations = Node.prototype.contains.call(form, target)
    ? opening(form)
    : [...opening(form), ...opening(target)]
  if (animations.length === 0) return Effect.sync(() => target.focus())
  const before = page.activeElement
  return Effect.promise(() => Promise.allSettled(animations)).pipe(
    Effect.andThen(Effect.sync(() => {
      if (!target.isConnected || target.childElementCount === 0) return
      const { activeElement, body } = form.ownerDocument
      if (page.activeElement === before || activeElement === null || activeElement === body) target.focus()
    }))
  )
}

// With a summary on the page people land on it, and its entries take them to each field.
const FocusErrors = Command.make(
  "OmegaForm.focusErrors",
  { args: { summary: Schema.UndefinedOr(Schema.String) } },
  ({ summary }) =>
    summary === undefined
      ? Renderer.Refs.use((refs) => refs.lookup(Root)).pipe(
          Effect.map(Option.map((form) => "ownerDocument" in form ? focusInvalidList(form) : undefined)),
          Effect.andThen(FormFocusInvalid.make({ ref: Root }).effect)
        )
      : Renderer.Refs.use((refs) => refs.lookup(Root)).pipe(
          Effect.flatMap(Option.match({
            onNone: () => Effect.void,
            onSome: (form) => focusSummary(form, summary)
          })),
          Effect.as(Component.noop)
        )
)

const LogMissing = Command.make(
  "OmegaForm.logMissing",
  { args: { form: Schema.String, names: Schema.Array(Schema.String) } },
  ({ form, names }) =>
    Effect.forEach(names, (name) =>
      Console.error(
        `OmegaForm ${form}: "${name}" isn't on the page and nobody gave it a value. `
        + "Put it in `initial`, or give it a default in the schema"
      ), { discard: true }).pipe(Effect.as(Component.noop))
)
// Unless people moved on while it saved.
const FocusRejected = Command.make(
  "OmegaForm.focusRejected",
  { args: { summary: Schema.UndefinedOr(Schema.String) } },
  ({ summary }) => afterSave(FocusErrors.make({ summary }).effect)
)

// Taking out a row takes its button too, and the focus with it. A new row is drawn only after the render.
const FocusRow = Command.make(
  "OmegaForm.focusRow",
  { args: { path: Schema.String, to: RowTarget } },
  ({ path, to }) =>
    Renderer.Refs.use((refs) => refs.lookup(Root)).pipe(
      Effect.map(Option.map((form) => "ownerDocument" in form ? focusRow(form, path, to) : undefined)),
      Effect.as(Component.noop)
    )
)

/** To the form, the provider of any app. */
export type TextsProvider = Component.SharedKey<"OmegaForm.texts", unknown>

/** The texts that come from a provider of the app: see `textsFrom`. The `trans` of the form goes over them. */
export interface ProviderTexts {
  /** The fixed messages under those of the provider. */
  readonly under: Trans | undefined
  readonly reads: { readonly shared: { readonly provider: TextsProvider; readonly optional: true } }
  readonly trans: (reads: { readonly shared: unknown }) => Trans | undefined
}

export type FormOptions<T, E, A, R> = Texts & {
  readonly save?: SaveWith<T, A, R> | undefined
  readonly followInitial?: FollowInitial<T, E, A> | undefined
  readonly provided?: ProviderTexts | undefined
  readonly omitUnfilledRows?: UnfilledRows | undefined
}
/** The props, whatever the values of the form are. */
interface AnyProps extends Omit<FormProps<unknown>, "initial"> {
  readonly initial?: unknown
}

type Kept = Session<ValidationIssue>
type FullModel = Model<Kept>
type FullStep<V> = Step<Kept, AnyProps, Report, V>
type FullPlugin<R = never> = Plugin<Kept, AnyProps, Report, R>

const isModel = (value: unknown): value is FullModel =>
  Predicate.isObject(value) && "session" in value && "starts" in value && "more" in value

const removed = slot<Removed>("rows")
/** The paths, with row keys, left out without a value when the last submit stopped. */
const missing = slot<ReadonlyArray<string>>("missing")
/** Kept in the model, since the browser goes on from the state of the server without its `from`. */
const posted = slot<true>("posted")

const missingOf = (model: FullModel) => missing.of(model) ?? []

/** `undefined` in a row that is gone: nothing changes there. */
const indexIn = ({ session }: FullModel, path: string) => indexPath(session.state.rowKeys, path)

export const formFor = <const Name extends string, T, E, A = T, R = never>(
  name: Name,
  schema: Schema.Codec<T, E>,
  options: FormOptions<T, E, A, R>,
  classes: Classes
) => {
  const { followInitial = false, omitUnfilledRows: lists, provided, save } = options
  const baseTrans = resolveTrans(options.trans)
  const root = describe(schema)
  const validate = issuesFor(schema)
  // Kept by draft, so the page loses the same rows as the value.
  const omission = decoderFor<Filled, never>((draft) => Result.succeed(withoutUnfilled(root, draft, lists)))
  const decoder = decoderFor((draft) =>
    Result.flatMap(omission.check(draft), ({ draft: filled, kept }) => errorsOnPage(validate(filled), kept))
  )
  const readField = fieldReaderFor(root, options)

  /** With row keys, the fields every `AutoGen` leaves out, nobody draws and nobody gave a value. */
  const missingIn = (state: FormState, collected: ReadonlyArray<Report>): ReadonlyArray<string> => {
    // Otherwise every edit of a valid form would walk the whole draft for nothing.
    if (!mayLeaveOut(collected)) return []
    const fields = fieldsIn(state, collected)
    const { kept } = Result.getOrThrow(omission.check(state.draft))
    return unfilled(root, state, isOutIn(collected))
      .filter((path) => isKept(kept, path) && !fields.some((field) => contains(field.path, path)))
      .map((path) => rowPath(state.rowKeys, path))
  }

  /** The ones still missing after an edit. One that comes back later waits for the next submit. */
  const withMissing = (model: FullModel, collected: ReadonlyArray<Report>): FullModel => {
    const before = missingOf(model)
    return before.length === 0
      ? model
      : missing.put(model, Arr.intersection(missingIn(model.session.state, collected), before))
  }

  const share = (
    model: FullModel,
    { collected, props }: { readonly collected: ReadonlyArray<Report>; readonly props: AnyProps },
    reads: { readonly shared: unknown }
  ): Shared => {
    const { session, starts } = model
    const missing = missingOf(model)
    const trans = mergeTrans(resolveTrans(props.trans), mergeTrans(baseTrans, provided?.trans(reads)))
    const fields = fieldsIn(session.state, collected)
    const whole = new Set(session.shown.length === 0 ? [] : fields.map(({ path }) => path))
    const known = [
      ...session.shown.map((issue) => formatIssue(issue, trans, !whole.has(issue.path))),
      ...rejections(session.state, rejectedIn(model)).map(({ key, message, params, path }) => ({
        path,
        message: (key === undefined ? undefined : trans?.(key, params)) ?? message
      }))
    ]
    const unfilledNow = missing.length > 0 || session.isValid === true ? missingIn(session.state, collected) : []
    const reported = Arr.intersection(unfilledNow, missing)
      .flatMap((path) => indexPath(session.state.rowKeys, path) ?? [])
    const found = [
      ...known,
      ...reported
        .filter((path) => !known.some((error) => error.path === path))
        .map((path) => formatIssue({ path, key: "validation.empty" }, trans))
    ]
    // A field that draws a whole list shows what is wrong with its items too.
    const drawnLists = found.length === 0
      ? []
      : fields.filter(({ path }) => lookup(root, path, session.state.draft)?.type === "array")
    const errors = found.map(({ message, path }) => ({
      message,
      path: drawnLists.find((list) => contains(list.path, path))?.path ?? path
    }))
    return {
      state: session.state,
      errors,
      messages: messagesByPath(errors),
      isValid: reported.length > 0 || (session.isValid === true && unfilledNow.length > 0) ? false : session.isValid,
      saving: isSaving(model),
      isPosted: posted.of(model) === true,
      removed: removed.of(model),
      trans,
      fields,
      summary: summaryOf(collected),
      start: starts,
      labels: Object.fromEntries(generatedIn(collected).flatMap(({ labels }) => Object.entries(labels))),
      isOut: isOutIn(collected)
    }
  }

  const reader: Reader<Kept, AnyProps, Report> = {
    codec: travelling(isModel, "not the state of a form"),
    begin: ({ from, initial }) => from?.session ?? startSession<ValidationIssue>(root, initial),
    edit: (session, { path, value }, { collected }) => {
      const index = indexPath(session.state.rowKeys, path)
      if (index === undefined) return undefined
      const isControl = fieldsIn(session.state, collected).some((field) => field.path === index)
      return changeField(root, decoder, session, index, value, isControl)
    },
    submit: (model) => {
      const { session, value } = trySubmit(decoder, model.session, missingOf(model).length > 0)
      // Only a valid draft loses its blank rows on the page: the errors of `save` name the rows it got.
      return {
        value,
        session: Option.isSome(value)
          ? { ...session, state: keepOnly(session.state, Result.getOrThrow(omission.check(session.state.draft))) }
          : session
      }
    }
  }

  const leftOut: FullPlugin = {
    name: missing.name,
    edited: (model, _, __, { collected }) => withMissing(model, collected),
    submit: (next) => (model, around) => {
      if (lists) {
        // A default may have changed since this draft was last checked, even by another form.
        omission.forget(model.session.state.draft)
        decoder.forget(model.session.state.draft)
      }
      const found = missingIn(model.session.state, around.collected)
      const after = next(missing.put(model, found.length === 0 ? undefined : found), around)
      if (after.submitted === undefined) {
        const names = Arr.dedupe(found.map(nameOf))
        return names.length === 0 ? after : { ...after, run: [...after.run ?? [], LogMissing.make({ form: name, names })] }
      }
      // Enter in a row left out takes the focus away with it.
      return lists && save === undefined
        ? { ...after, model: withoutRejections(after.model), run: [FocusSubmit.make()] }
        : after
    }
  }

  const listed: FullPlugin = {
    name: removed.name,
    edited: (model) => removed.put(model, undefined),
    submit: (next) => (model, around) => next(removed.put(model, undefined), around)
  }

  const left: FullStep<string> = (model, path) => {
    const index = indexIn(model, path)
    return { model: index === undefined ? model : { ...model, session: leaveField(decoder, model.session, index) } }
  }
  const addedRow: FullStep<string> = (model, path) => {
    const list = indexIn(model, path)
    if (list === undefined) return { model }
    const session = addRowTo(root, decoder, model.session, list)
    const added = rows(session.state, list).at(-1)
    return {
      model: removed.put({ ...model, session }, undefined),
      run: added === undefined
        ? []
        : [FocusRow.make({ path: rowPath(session.state.rowKeys, added.path), to: "control" })]
    }
  }
  const removedRow: FullStep<string> = (model, path) => {
    const gone = indexIn(model, path)
    if (gone === undefined) return { model }
    const keys = segments(gone)
    const [list, index] = [keys.slice(0, -1).join("."), Number(keys.at(-1))]
    const session = removeRowFrom(root, decoder, model.session, list, index)
    const left = rows(session.state, list)
    // The row that takes its place, or the one before, or the button that adds one.
    const next = left[index] ?? left.at(-1)
    return {
      model: removed.put({ ...model, session }, { path, row: index + 1, left: left.length }),
      run: [FocusRow.make({
        path: rowPath(session.state.rowKeys, next?.path ?? list),
        to: next === undefined ? "add" : "row"
      })]
    }
  }
  const addedStruct: FullStep<string> = (model, path) => {
    const index = indexIn(model, path)
    if (index === undefined) return { model }
    const session = addStructTo(root, decoder, model.session, index)
    return {
      model: removed.put({ ...model, session }, undefined),
      run: [FocusRow.make({ path, to: "section" })]
    }
  }
  const removedStruct: FullStep<string> = (model, path, { collected }) => {
    const index = indexIn(model, path)
    if (index === undefined) return { model }
    const session = changeField(root, decoder, model.session, index, undefined, false)
    return {
      model: removed.put(withMissing({ ...model, session }, collected), undefined),
      run: [FocusRow.make({ path, to: "section-add" })]
    }
  }

  /** From the newest `initial` when one is waiting, else from where the form started or last saved. */
  const restarted: FullStep<undefined> = (model, _, { again, props }) => ({
    model: again(
      model,
      isWaiting(model) ? clearSession(root, model.session, props.initial) : resetSession(model.session)
    )
  })
  const cleared: FullStep<undefined> = (model, _, { again }) => ({
    model: again(model, clearSession(root, model.session))
  })

  const follow = followInitial === false ? undefined : followWith<Kept, AnyProps, Report>({
    restart: (session, { initial }) => followSession(root, session, initial),
    isBaseline: ({ state }, { initial }) => isBaseline(root, state, initial),
    isStart: ({ state }, { initial }) => isStart(root, state, initial),
    answer: Predicate.isFunction(followInitial)
      // SAFETY: `result` is what `save` succeeded with, and `value` what it was given.
      ? ({ result, value }) => followInitial(result as A, value as T)
      : undefined
  })

  const saves: FullPlugin<R> | undefined = save && savingWith<Kept, AnyProps, Report, R>({
    save,
    saved: (session, sent) => ({ ...session, state: saved(session.state, sent) }),
    focusRefused: (hasErrors, collected) =>
      FocusRejected.make({ summary: hasErrors ? summaryOf(collected) : undefined }),
    ...follow?.saving
  })

  const plugins: ReadonlyArray<FullPlugin<R>> = [
    { name: posted.name, begin: ({ from }, before) => (before === undefined ? from : posted.of({ more: before })) && true },
    leftOut,
    listed,
    refusedBefore(
      ({ from: { kept, rejected = [] } = {} }) =>
        kept === undefined ? rejected : rejected.map((error) => ({ ...error, path: onPage(kept, error.path) })),
      saves
    ),
    ...follow === undefined ? [] : [follow.plugin],
    leavingWith({ restart: restarted, asks: ({ askBeforeLeaving = true }) => askBeforeLeaving }),
    ...provided === undefined ? [] : [{ name: "texts", reads: provided.reads }]
  ]

  const props: Schema.Codec<FormProps<E>> = Schema.Struct({
    askBeforeLeaving: Schema.optional(Schema.Boolean),
    initial: Schema.optional(Schema.declare((_): _ is Initial<E> => true)),
    from: Schema.optional(Schema.declare((_): _ is Posted => true)),
    trans: Schema.optional(Schema.declare((_): _ is TransInput => true))
  })

  const made = formWith<Name, Kept, AnyProps, Report, { readonly shared: unknown }, Shared, FormParts<T, E>, A, R>({
    name,
    // SAFETY: inside the form `initial` is any value: the reader gives it its place in the schema.
    props: props as never,
    reports: Report,
    reader,
    plugins,
    focus: (collected) => FocusErrors.make({ summary: summaryOf(collected) }),
    changed: follow?.changed,
    share,
    parts: (p, form, model) => {
      const { saving, state } = form
      const { class: shared, ...mark } = marked(classes, "submit")
      const rowParts = rowPartsFor(p, form, classes, {
        added: (path) => asks(addedRow, path),
        removed: (path) => asks(removedRow, path)
      }, form.summary ?? p.id("rows"))
      const button = (step: FullStep<undefined>) =>
        p.part("button", (b) => b.attr("type", "button").on("click", asks(step)))
      return {
        root: rootPart(p, follow?.left),
        submit: replaceable(submitPart(p, saving, mark), shared),
        reset: button(restarted),
        clear: button(cleared),
        field: fieldPartFor(p, form, readField, {
          changed: (path, value) => Message.ChangedField({ path, value, typed: true }),
          left: (path) => asks(left, path)
        }),
        // SAFETY: the core returns one of the tags the schema gives the union at `path`.
        tag: ((path = "") => {
          const index = indexPath(state.rowKeys, path)
          return index === undefined ? null : tagAt(root, state.draft, index)
        }) as TagPart<E>,
        // SAFETY: only the type of a row's path changes, from the text that holds its key.
        array: <const P extends string>(path: P) => rowParts(path) as ListParts<`${P}.${number}`>,
        // SAFETY: the core starts the draft from the schema and writes only at its paths.
        values: withoutPending(state.draft) as RootDraft<T, E>,
        isDirty: isDirty(model),
        isValid: form.isValid,
        submitted: state.submitted,
        saving
      }
    }
  })

  // SAFETY: outside it, `initial` has the type of the schema.
  const Form: FormComponent<Name, FormProps<E>, FormParts<T, E>, A, R, Shared, Report> = made as never

  return {
    Form,
    readField,
    root,
    i18nNamespace: options.i18nNamespace,
    /** The messages of what people do in the components inside the form. Paths have row keys. */
    did: {
      left: (path: string) => asks(left, path),
      addedRow: (path: string) => asks(addedRow, path),
      removedRow: (path: string) => asks(removedRow, path),
      addedStruct: (path: string) => asks(addedStruct, path),
      removedStruct: (path: string) => asks(removedStruct, path)
    }
  }
}

export type Made<Name extends string, T, E, A, R> = ReturnType<typeof formFor<Name, T, E, A, R>>
