import { Effect, Option, Predicate, Result, Schema, SchemaIssue, SchemaTransformation } from "effect"
import { fromJson, toJson } from "./json.ts"
import type { Node } from "./meta.ts"
import { contains, segments } from "./path.ts"
import {
  addRow,
  change,
  follow,
  followRows,
  type FormState,
  init,
  rejections,
  removeRow,
  reset,
  submit
} from "./state.ts"
import type { FieldError } from "./validate.ts"

export interface Session<E extends { readonly path: string } = FieldError> {
  readonly state: FormState
  readonly shown: ReadonlyArray<E>
  /** `undefined` until something validates this draft. */
  readonly isValid: boolean | undefined
}

/**
 * A session goes from the server to the browser with the page, so the form goes on from the elements and the text
 * already there. One with a value JSON can't say doesn't: the browser then draws the form from the start.
 */
export const sessionSchema = <
  E extends { readonly path: string } = FieldError,
  S extends Session<E> = Session<E>
>() => {
  const isSession = (value: unknown): value is S =>
    Predicate.isObject(value) && "state" in value && "shown" in value
  const forbid = (message: string) => Effect.fail(new SchemaIssue.Forbidden({ message }))
  return Schema.declare(isSession, {
    toCodecJson: () =>
      Schema.link<S>()(
        Schema.Json,
        SchemaTransformation.transformEffect({
          decode: (json) => {
            const session = fromJson(json)
            return isSession(session) ? Effect.succeed(session) : forbid("not the state of a form")
          },
          encode: (session) =>
            Option.match(toJson(session), {
              onNone: () => forbid("the form holds a value JSON can't say, such as a file"),
              onSome: (json) => Effect.succeed(json)
            })
        })
      )
  })
}

export const Session = sessionSchema()

export type Validate<T, E extends { readonly path: string } = FieldError> = (
  draft: unknown
) => Result.Result<T, ReadonlyArray<E>>

export interface Decoder<T, E extends { readonly path: string } = FieldError> {
  readonly check: Validate<T, E>
  /** Forgets the value it hands out: whoever gets it may change its dates or wipe its secrets. */
  readonly take: Validate<T, E>
  readonly forget: (draft: unknown) => void
}

export const decoderFor = <T, E extends { readonly path: string } = FieldError>(
  validate: Validate<T, E>
): Decoder<T, E> => {
  const known = new WeakMap<object, ReturnType<Validate<T, E>>>()
  const check: Validate<T, E> = (draft) => {
    if (!Predicate.isObjectOrArray(draft)) return validate(draft)
    const before = known.get(draft)
    if (before !== undefined) return before
    const result = validate(draft)
    known.set(draft, result)
    return result
  }
  const forget: Decoder<T, E>["forget"] = (draft) => {
    if (Predicate.isObjectOrArray(draft)) known.delete(draft)
  }
  return {
    check,
    take: (draft) => {
      const result = check(draft)
      if (Result.isSuccess(result)) forget(draft)
      return result
    },
    forget
  }
}

export const startSession = <E extends { readonly path: string } = FieldError>(
  root: Node,
  initial?: unknown
): Session<E> => ({
  state: init(root, initial),
  shown: [],
  isValid: undefined
})

const shownPaths = <E extends { readonly path: string }>({ shown }: Session<E>): ReadonlySet<string> =>
  new Set(shown.map(({ path }) => path))

const recheck = <E extends { readonly path: string }, S extends Session<E>>(
  decoder: Decoder<unknown, E>,
  session: S,
  shows: (path: string) => boolean
): S =>
  Result.match(decoder.check(session.state.draft), {
    onSuccess: () => ({ ...session, shown: [], isValid: true }),
    onFailure: (errors) => ({ ...session, shown: errors.filter(({ path }) => shows(path)), isValid: false })
  })

/** Which errors stay on show after an edit, by the paths of those on show before it. */
export type Shows = (paths: ReadonlySet<string>) => (path: string) => boolean

const same: Shows = (paths) => (path) => paths.has(path)

/** One control for a whole list shows the errors of its items, wherever they moved. */
export const inControl = (field: string): Shows => (paths) => {
  const own = [...paths].some((path) => contains(field, path))
  return (path: string) => paths.has(path) || (own && contains(field, path))
}

/** The session after an edit gave `state`. */
export const withEdit = <E extends { readonly path: string }, S extends Session<E>>(
  decoder: Decoder<unknown, E>,
  session: S,
  state: FormState,
  shows: Shows = same
): S => {
  if (state === session.state) return session
  const next: S = { ...session, state, isValid: undefined }
  return session.shown.length === 0 ? next : recheck(decoder, next, shows(shownPaths(session)))
}

// One of the errors on show may depend on another field. New ones wait for a submit.
export const changeField = <E extends { readonly path: string }>(
  root: Node,
  decoder: Decoder<unknown, E>,
  session: Session<E>,
  path: string,
  value: unknown,
  /** Whether one control draws all of `path`. Otherwise its fields show their own errors. */
  isControl: boolean
): Session<E> =>
  withEdit(decoder, session, change(root, session.state, path, value), isControl ? inControl(path) : same)

// Fields that come with a new row or struct show their errors only on submit.
const keepingShown = <E extends { readonly path: string }>(
  decoder: Decoder<unknown, E>,
  session: Session<E>,
  state: FormState
): Session<E> => {
  if (state === session.state) return session
  const next: Session<E> = { ...session, state, isValid: undefined }
  if (session.shown.length === 0) return next
  const paths = new Set(followRows(session.state.rowKeys, state.rowKeys, shownPaths(session)))
  return recheck(decoder, next, (path) => paths.has(path))
}

export const addRowTo = <E extends { readonly path: string }>(
  root: Node,
  decoder: Decoder<unknown, E>,
  session: Session<E>,
  path: string
): Session<E> => keepingShown(decoder, session, addRow(root, session.state, path))

export const addStructTo = <E extends { readonly path: string }>(
  root: Node,
  decoder: Decoder<unknown, E>,
  session: Session<E>,
  path: string
): Session<E> => keepingShown(decoder, session, change(root, session.state, path, {}))

export const removeRowFrom = <E extends { readonly path: string }>(
  root: Node,
  decoder: Decoder<unknown, E>,
  session: Session<E>,
  path: string,
  index: number
): Session<E> => keepingShown(decoder, session, removeRow(root, session.state, path, index))

// A change around the field, such as a new row, isn't one people made in it. The one of a tag counts on its union.
const isTouched = ({ edited }: FormState, path: string): boolean => {
  const keys = segments(path)
  return edited.includes(path) || (keys.at(-1) === "_tag" && edited.includes(keys.slice(0, -1).join(".")))
}

export const leaveField = <E extends { readonly path: string }, S extends Session<E>>(
  decoder: Decoder<unknown, E>,
  session: S,
  path: string
): S => {
  if (!isTouched(session.state, path)) return session
  const paths = shownPaths(session)
  return recheck(decoder, session, (shown) => paths.has(shown) || contains(path, shown))
}

// A submit that is stopped keeps `edited`: the server's errors on those fields are still out of date.
export const trySubmit = <T, E extends { readonly path: string }, S extends Session<E>>(
  decoder: Decoder<T, E>,
  session: S & Session<E>,
  stopped = false
): { readonly session: S; readonly value: Option.Option<T> } => {
  const stop = (shown: ReadonlyArray<E>) => ({
    session: { ...session, state: { ...session.state, submitted: true }, shown, isValid: false },
    value: Option.none()
  })
  const { draft } = session.state
  return Result.match(stopped ? decoder.check(draft) : decoder.take(draft), {
    onSuccess: (value) =>
      stopped
        ? stop([])
        : {
            session: { ...session, state: submit(session.state), shown: [], isValid: true },
            value: Option.some(value)
          },
    onFailure: stop
  })
}

export const resetSession = <E extends { readonly path: string }>(session: Session<E>): Session<E> => ({
  state: reset(session.state),
  shown: [],
  isValid: undefined
})

/** Starts again from the defaults of the schema, or from another `initial`. */
export const clearSession = <E extends { readonly path: string }>(
  root: Node,
  session: Session<E>,
  initial?: unknown
): Session<E> => resetSession({ ...session, state: { ...init(root, initial), nextKey: session.state.nextKey } })

export const followSession = <E extends { readonly path: string }>(
  root: Node,
  session: Session<E>,
  initial: unknown
): Session<E> => ({ state: follow(root, session.state, initial), shown: [], isValid: undefined })

export const visibleErrors = (session: Session, rejected: ReadonlyArray<FieldError>): ReadonlyArray<FieldError> => [
  ...session.shown,
  ...rejections(session.state, rejected)
]
