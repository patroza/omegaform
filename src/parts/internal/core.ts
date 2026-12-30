import { Result, Schema, type SchemaAST as AST } from "effect"
import { identity } from "effect/Function"
import type { Component, View } from "effect/ui"
import { FormFocusInvalid } from "effect/ui/kit"
import { checkWith, fill, type Issue, secretIn, writeIn } from "../../core/plain.ts"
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
} from "../../form/form.ts"
import type { Words } from "./words.ts"
import { type Around, around } from "../../form/around.ts"

export type { Issue } from "../../core/plain.ts"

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

/** What a small form is made of. Every `Form.with…` function changes one part of it. */
export interface Spec<R = never> {
  readonly name: string
  readonly schema: Schema.Codec<unknown, unknown>
  readonly plugin?: AnyPlugin<Plain, PlainProps, never, R>
  /** The values the form starts from. */
  readonly fills?: (ast: AST.AST, initial: PlainProps["initial"]) => PlainProps["initial"]
  /** Errors that don't come from the schema. */
  readonly issues?: (state: State) => ReadonlyArray<Issue>
  /** The id of the control of the field at `path`. */
  readonly idOf?: (path: string) => string
  /** What the errors say. */
  readonly messages?: Words
  /** How the state travels from the server's page to the browser. As plain JSON, unless the page has other values. */
  readonly codec: Schema.Codec<State, unknown>
  /** What the form reads from above it. Without it, only whether something there needs a feature the form lacks. */
  readonly reads?: Component.SharedReads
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
  /** The current values, encoded and not validated. */
  readonly values: unknown
  /** Makes the parts of this form. */
  readonly own: Parts<PlainProps>
  /** The id of the control of the field at `path`: its label and a link to it name the same. */
  readonly idOf: (path: string) => string
  /** The texts `Form.withMessages` gave. */
  readonly messages: Words
  readonly "~Has": { readonly [K in Has]: true }
}

/** What a form writes at `path`, by itself or with `$.send`. */
export const write = (path: string, value: PlainProps["initial"]) => Message.ChangedField({ path, value })

/** The `<form>`, required: `root(form)(h.form)`. */
export const root = (form: Any): View.Part<"form", []> => rootPart(form.own)

const issuesIn = (result: Result.Result<unknown, ReadonlyArray<Issue>>): ReadonlyArray<Issue> =>
  Result.isFailure(result) ? result.failure : []
const pathsOf = (issues: ReadonlyArray<Issue>) => [...new Set(issues.map(({ path }) => path))]

/** The component of a small form. */
export const make = <R>(
  { codec, fills, idOf, issues, messages, name, plugin = identity, reads = around, schema }: Spec<R>
) => {
  const { ast } = schema
  const check = checkWith(schema)
  /** What is still wrong at the paths that show an error. */
  const stillWrong = (draft: Draft, shown: Plain["shown"]) =>
    shown.length === 0 ? [] : issuesIn(check(draft)).filter(({ path }) => shown.includes(path))

  return formWith({
    name,
    props: Schema.Struct({ initial: Schema.optional(Schema.Unknown) }),
    reports: Schema.Never,
    plugins: plugin,
    reads,
    focus: () => FormFocusInvalid.make({ ref: Root }),
    reader: {
      codec,
      begin: ({ initial }: PlainProps): Plain => {
        const draft = fill(ast, (fills === undefined ? initial : fills(ast, initial)) ?? {})
        const secret = secretIn([ast], draft)
        if (secret !== undefined) {
          throw new Error(
            `OmegaForm ${name}: "${secret}" is a secret. Leave it out of \`initial\`, which is in the server's page`
          )
        }
        return { state: { draft, baseline: draft, submitted: false, edited: [] }, shown: [] }
      },
      edit: (session, { path, value }) => {
        const { shown, state } = session
        const draft = writeIn(ast, state.draft, path, value)
        if (draft === state.draft) return session
        // An error goes as soon as it is put right. New ones wait for the next submit.
        return {
          shown: pathsOf(stillWrong(draft, shown)),
          state: { ...state, draft, edited: state.edited.includes(path) ? state.edited : [...state.edited, path] }
        }
      },
      submit: ({ session: { state } }) => {
        const result = check(state.draft)
        return {
          value: Result.getSuccess(result),
          session: {
            shown: pathsOf(issuesIn(result)),
            state: { ...state, submitted: true, edited: Result.isSuccess(result) ? [] : state.edited }
          }
        }
      }
    },
    share: (state: State, _, { leaving }: Around): Shared => {
      if (reads === around && leaving !== undefined) {
        throw new Error(`OmegaForm ${name}: what is around the form needs the plug-in "leaving". Add \`Form.withLeaving\``)
      }
      const { session: { shown, state: { draft } } } = state
      return { state, issues: [...stillWrong(draft, shown), ...issues?.(state) ?? []] }
    },
    parts: (p, { issues }: Shared, state) => ({
      state,
      issues,
      tools: { ast, check },
      own: p,
      messages,
      idOf: idOf ?? ((path) => p.id("field", path)),
      values: state.session.state.draft,
      isDirty: isDirty(state),
      isSubmitted: state.session.state.submitted
    })
  })
}
