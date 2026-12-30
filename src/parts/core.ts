import { Option, Result, Schema, type SchemaAST as AST } from "effect"
import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { FormFocusInvalid } from "effect/ui/kit"
import { checkWith, fill, type Issue, secretIn, writeIn } from "../core/plain.ts"
import type { Initial, RootDraft } from "../core/shape.ts"
import {
  formWith,
  isDirty,
  Message,
  type Model,
  type Parts,
  type Plugin as AnyPlugin,
  Root,
  rootPart,
  type Session,
  type Step as AnyStep
} from "../form/form.ts"
import { type Around, around } from "../form/around.ts"

export type { Issue } from "../core/plain.ts"

/** What a small form keeps: the values, and the paths whose errors show. */
export interface Plain extends Session {
  readonly shown: ReadonlyArray<string>
}

export interface PlainProps {
  readonly initial?: unknown
}

export type State = Model<Plain>

/** A step of a plug-in for a small form: what it does with the state when a message asks for it. */
export type Step<V, R = never> = AnyStep<Plain, PlainProps, never, V, R>

type Draft = Plain["state"]["draft"]

/** How a plug-in gets at the form it is in. */
export interface Tools {
  readonly ast: AST.AST
  readonly check: (draft: Draft) => Result.Result<unknown, ReadonlyArray<Issue>>
}

/** A feature of a small form, given to `make`. */
export interface Plugin<Name extends string, R = never, T = unknown> extends AnyPlugin<Plain, PlainProps, never, R> {
  readonly name: Name
  /** The type of the values it takes, for `make`: those of the schema have to fit. */
  readonly "~T"?: (value: T) => void
  /** The values the form starts from. */
  readonly fills?: (ast: AST.AST, initial: PlainProps["initial"]) => PlainProps["initial"]
  /** Errors that don't come from the schema. */
  readonly issues?: (state: State) => ReadonlyArray<Issue>
  /** The id of the control of the field at `path`. */
  readonly idOf?: (path: string) => string
  /** How the state travels from the server's page to the browser. Without it, as plain JSON. */
  readonly codec?: Schema.Codec<State, unknown>
}

/** What components inside the form read. */
export interface Shared {
  readonly state: State
  readonly issues: ReadonlyArray<Issue>
}

/** Any form with at least these plug-ins: a part that needs one asks for it here. */
export interface Any<Has extends string = never> {
  readonly state: State
  readonly issues: ReadonlyArray<Issue>
  readonly tools: Tools
  /** Makes the parts of this form. */
  readonly own: Parts<PlainProps>
  /** The id of the control of the field at `path`: its label and a link to it name the same. */
  readonly idOf: (path: string) => string
  readonly "~Has": { readonly [K in Has]: true }
}

/** The form in its `view`: give it to the parts. */
export interface Handle<T, E, Has extends string = never> extends Any<Has> {
  /** The current values, encoded and not validated. */
  readonly values: RootDraft<T, E>
  /** Whether anything has changed since `initial` or the last save. */
  readonly isDirty: boolean
  /** Whether a submission was attempted, even if unsuccessful. */
  readonly submitted: boolean
  /** The type of the fields, for paths. */
  readonly "~E"?: (fields: E) => E
}

export interface Form<T, E, Has extends string, R> {
  <M>(h: Html.H<M>, options: {
    readonly key?: string
    readonly props?: { readonly initial?: Initial<E> | undefined }
    readonly onEmit?: { readonly Submitted: (event: { readonly value: T }) => M }
    readonly view: (parts: { readonly form: Handle<T, E, Has> }) => View.Content<M>
  }): View.Content<M, R>
}

export interface Made<Name extends string, T, E, Has extends string, R> {
  readonly name: Name
  readonly schema: Schema.Codec<T, E>
  readonly Form: Form<T, E, Has, R>
}

/** What a form writes at `path`, by itself or with `$.send`. */
export const write = (path: string, value: PlainProps["initial"]) => Message.ChangedField({ path, value })

/** The `<form>`, required: `root(form)(h.form)`. */
export const root = (form: Any): View.Part<"form", []> => rootPart(form.own)

const pathsOf = (issues: ReadonlyArray<Issue>) => [...new Set(issues.map(({ path }) => path))]

/**
 * Creates a form that loads only what it is given. It holds the values, checks them on submit and moves the focus to
 * the first error: everything else is a plug-in here, or a function in the `view`.
 */
export const make = <const Name extends string, T, E, Has extends string = never, R = never>(
  name: Name,
  schema: Schema.Codec<T, E>,
  ...plugins: ReadonlyArray<Plugin<Has, R, T>>
): Made<Name, T, E, Has, R> => {
  const { ast } = schema
  const check = checkWith(schema)
  const tools: Tools = { ast, check }
  const failing = (draft: Draft) => Result.match(check(draft), { onSuccess: () => [], onFailure: (issues) => issues })

  const issuesOf = (state: State) => {
    const { session: { shown, state: { draft } } } = state
    return [
      ...shown.length === 0 ? [] : failing(draft).filter(({ path }) => shown.includes(path)),
      ...plugins.flatMap((plugin) => plugin.issues?.(state) ?? [])
    ]
  }

  const lacking = Object.entries(around).filter(([name]) => !plugins.some((plugin) => plugin.name === name))
  const refuseAround = (found: Around) => {
    const lack = lacking.find(([name]) => found[name] !== undefined)
    if (lack !== undefined) {
      throw new Error(`OmegaForm ${name}: what is around the form needs the plug-in "${lack[0]}". Give it to \`make\``)
    }
  }

  const named = plugins.find(({ idOf }) => idOf !== undefined)?.idOf

  const Form = formWith({
    name,
    props: Schema.Struct({ initial: Schema.optional(Schema.Unknown) }),
    reports: Schema.Never,
    plugins: [...plugins, { name: "around", reads: Object.fromEntries(lacking) }],
    focus: () => FormFocusInvalid.make({ ref: Root }),
    reader: {
      // SAFETY: what comes back is what the server's page was given.
      codec: plugins.find(({ codec }) => codec !== undefined)?.codec ?? Schema.Unknown as Schema.Codec<never, unknown>,
      begin: ({ initial }: PlainProps): Plain => {
        const filled = plugins.reduce((values, plugin) => plugin.fills?.(ast, values) ?? values, initial)
        const draft = fill(ast, filled ?? {})
        const secret = secretIn([ast], draft)
        if (secret !== undefined) {
          throw new Error(
            `OmegaForm ${name}: "${secret}" is a secret. Leave it out of the values a form starts from: `
            + "they are in the page the server sends"
          )
        }
        return { state: { draft, baseline: draft, submitted: false, edited: [] }, shown: [] }
      },
      edit: (session, { path, value }) => {
        const { shown, state } = session
        const draft = writeIn(ast, state.draft, path, value)
        if (draft === state.draft) return session
        // An error goes as soon as it is put right. New ones wait for the next submit.
        const failed = shown.length === 0 ? [] : pathsOf(failing(draft))
        return {
          shown: shown.filter((one) => failed.includes(one)),
          state: { ...state, draft, edited: state.edited.includes(path) ? state.edited : [...state.edited, path] }
        }
      },
      submit: ({ session: { state } }) =>
        Result.match(check(state.draft), {
          onSuccess: (value) => ({
            value: Option.some(value),
            session: { shown: [], state: { ...state, submitted: true, edited: [] } }
          }),
          onFailure: (issues) => ({
            value: Option.none(),
            session: { shown: pathsOf(issues), state: { ...state, submitted: true } }
          })
        })
    },
    share: (state: State, _, found: Around): Shared => {
      refuseAround(found)
      return { state, issues: issuesOf(state) }
    },
    parts: (p, { issues }: Shared, state) => ({
      form: {
        state,
        issues,
        tools,
        own: p,
        idOf: named ?? ((path) => p.id("field", path)),
        values: state.session.state.draft,
        isDirty: isDirty(state),
        submitted: state.session.state.submitted
      }
    })
  })
  // SAFETY: the draft starts from the schema and is written only at its paths, and `Has` says which plug-ins it has.
  return { name, schema, Form: Form as never }
}
