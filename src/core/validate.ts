import { Match, Predicate, Redacted, Result, Schema, SchemaAST as AST, type SchemaIssue } from "effect"
import { dateProblem, isPendingDate, isPendingTime } from "./date.ts"
import { candidate } from "./draft.ts"
import { type ArrayNode, describe, filterMeta, holdsSecret, isDeclared, lookup, type Node } from "./meta.ts"
import { around, child, get } from "./path.ts"
import {
  type English,
  englishNumber,
  englishText,
  type FieldError,
  formatWith,
  type IssueText,
  type KeyedText,
  lengthText,
  numberText,
  type RowsText,
  say,
  type Translation,
  translationIn,
  type ValidationIssue,
  written
} from "./messages.ts"
import { type ErrorKey, resolveTrans, type TransInput } from "./trans.ts"

export type { FieldError, ValidationIssue } from "./messages.ts"
export type { Trans } from "./trans.ts"

/** An error of the server. With a `key`, `trans` can translate its message: `.errors.` keeps it apart from our own. */
export interface ServerError extends FieldError {
  readonly key?: ErrorKey
  readonly params?: Readonly<Record<string, string | number>>
}

const longDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })

const spoken = (day: unknown) => longDate.format(new Date(String(day)))

const listed = (names: ReadonlyArray<string>) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`

const englishRest = {
  "validation.again": () => "Enter it again",
  "validation.array.minLength": ({ minLength }) => `Choose at least ${String(minLength)}`,
  "validation.array.maxLength": ({ maxLength }) => `Choose ${String(maxLength)} or fewer`,
  "validation.rows.minLength": ({ minLength, missing }) =>
    minLength === missing
      ? `Add at least ${String(minLength)}`
      : `Add ${String(missing)} more. You need at least ${String(minLength)}`,
  "validation.rows.maxLength": ({ extra, maxLength }) =>
    `Remove ${String(extra)}. You can have up to ${String(maxLength)}`,
  "validation.date.missing": (missing) =>
    `Enter ${listed(["day", "month", "year"].flatMap((part) => missing[part] === true ? [`the ${part}`] : []))}`,
  "validation.date.day": ({ last }) => `Enter a day from 1 to ${String(last)}`,
  "validation.date.month": () => "Enter the month as a number from 1 to 12",
  "validation.date.year": () => "Enter the year with 4 digits",
  "validation.date.min": ({ minimum, isExclusive }) =>
    isExclusive === true ? `Enter a date after ${spoken(minimum)}` : `Enter ${spoken(minimum)} or later`,
  "validation.date.max": ({ maximum, isExclusive }) =>
    isExclusive === true ? `Enter a date before ${spoken(maximum)}` : `Enter ${spoken(maximum)} or earlier`,
  "validation.time.expected": () => "Enter a time like 14:30"
} satisfies English

// Every topic, so the compiler asks for a message for each key.
const english: Required<English> = Object.assign({}, englishText, englishNumber, englishRest)

export const formatIssue = formatWith(english)

const tooFewRows = (minLength: number, length: number): RowsText => ({
  key: "validation.rows.minLength",
  params: { minLength, missing: minLength - length }
})

interface OpenTag {
  readonly path: string
  readonly value: unknown
  readonly options: ReadonlyArray<AST.LiteralValue>
}

interface Context {
  readonly nodeAt: (path: string) => Node | undefined
  readonly openTagAt: (path: string) => OpenTag | undefined
  /** How many rows the list at `path` has. */
  readonly rowsAt: (path: string) => number
  /** Inside a secret, whose value no message may show. */
  readonly secret: boolean
  /** The secret path that holds `path`, if one does. */
  readonly secretAround: (path: string) => string | undefined
  /** The `key` of the filter around, for the text it returns. */
  readonly translation: Translation
}

const shown = (input: unknown, { secret }: Context): string => secret ? "<redacted>" : String(input)

const parseOptions: AST.ParseOptions = { errors: "all", reportInput: true }

const join = (path: ReadonlyArray<PropertyKey>): string => path.map(String).join(".")

const optionsOf = (ast: AST.AST | undefined): ReadonlyArray<AST.LiteralValue> | undefined =>
  ast !== undefined && AST.isUnion(ast) && ast.types.every(AST.isLiteral)
    ? ast.types.map((literal) => literal.literal)
    : undefined

// People type a day, which is its midnight in UTC: with a limit at noon, that day is too early for a minimum and
// early enough for a maximum.
const dateMin = (bound: unknown, isExclusive: boolean): IssueText => {
  const [day, time] = String(bound).split("T")
  return say("validation.date.min", { minimum: day, isExclusive: isExclusive || time !== "00:00:00.000Z" })
}

const dateMax = (bound: unknown, isExclusive: boolean): IssueText => {
  const [day, time] = String(bound).split("T")
  return say("validation.date.max", { maximum: day, isExclusive: isExclusive && time === "00:00:00.000Z" })
}

const pendingMessage = (input: unknown): IssueText | undefined => {
  if (isPendingTime(input)) return say("validation.time.expected")
  const problem = isPendingDate(input) ? dateProblem(input.parts) : undefined
  return problem && say(problem.key, problem.params)
}

/** What a list says: `rows` when it is drawn as rows. */
const listText = ({ filter }: SchemaIssue.Filter, length: number): IssueText | undefined => {
  const { id, payload } = filterMeta(filter)
  const minLength = (minLength: unknown): IssueText => ({
    ...(minLength === 1 ? say("validation.empty") : say("validation.array.minLength", { minLength })),
    rows: tooFewRows(Number(minLength), length)
  })
  const maxLength = (maxLength: unknown): KeyedText => ({
    ...say("validation.array.maxLength", { maxLength }),
    rows: { key: "validation.rows.maxLength", params: { maxLength, extra: length - Number(maxLength) } }
  })
  return Match.value(id).pipe(
    Match.when("effect/schema/isMinLength", () => minLength(payload["minLength"])),
    Match.when("effect/schema/isMaxLength", () => maxLength(payload["maxLength"])),
    Match.when("effect/schema/isBetweenLength", () =>
      length < Number(payload["minimum"]) ? minLength(payload["minimum"]) : maxLength(payload["maximum"])),
    Match.orElse(() => undefined)
  )
}

const dateText = ({ filter, input }: SchemaIssue.Filter): IssueText | undefined => {
  const { id, payload } = filterMeta(filter)
  return Match.value(id).pipe(
    Match.when("effect/schema/isGreaterThanOrEqualToDate", () => dateMin(payload["minimum"], false)),
    Match.when("effect/schema/isGreaterThanDate", () => dateMin(payload["exclusiveMinimum"], true)),
    Match.when("effect/schema/isLessThanOrEqualToDate", () => dateMax(payload["maximum"], false)),
    Match.when("effect/schema/isLessThanDate", () => dateMax(payload["exclusiveMaximum"], true)),
    Match.when("effect/schema/isBetweenDate", () => {
      const below = payload["exclusiveMinimum"] === true
      const above = payload["exclusiveMaximum"] === true
      const minimum = new Date(String(payload["minimum"]))
      return Predicate.isDate(input) && (below ? input <= minimum : input < minimum)
        ? dateMin(payload["minimum"], below)
        : dateMax(payload["maximum"], above)
    }),
    Match.orElse(() => undefined)
  )
}

// A custom check can supply a message on the inner issue.
const checkMessage = (issue: SchemaIssue.Filter, context: Context): IssueText | undefined =>
  (Array.isArray(issue.input) ? listText(issue, issue.input.length) : lengthText(issue))
    ?? numberText(issue, shown(issue.input, context))
    ?? dateText(issue)

const leafMessage = (issue: SchemaIssue.Leaf, path: string, context: Context): IssueText => {
  const { nodeAt } = context
  return Match.value(issue).pipe(
    Match.tags({
      MissingKey: () => say("validation.empty"),
      InvalidType: ({ ast, input }) => {
        const pending = pendingMessage(input)
        if (pending !== undefined) return pending
        if (input === undefined || AST.isString(ast)) return say("validation.empty")
        if (AST.isBoolean(ast)) return say("validation.not_a_valid", { type: "boolean" })
        if (AST.isNumber(ast)) return say("validation.number.expected", { actualValue: shown(input, context) })
        const options = AST.isArrays(ast) ? optionsOf(ast.rest[0]) : undefined
        return options === undefined
          ? say("validation.not_a_valid")
          : say("validation.not_a_valid", { type: "multiple", message: options.join(", ") })
      },
      InvalidValue: () => {
        const node = nodeAt(path)
        return node?.type === "string" && node.format === "email"
          ? say("validation.email.invalid")
          : say("validation.not_a_valid")
      }
    }),
    Match.orElse(() => say("validation.not_a_valid"))
  )
}

/**
 * Effect checks a `Schema.Redacted` without saying what failed inside it. Decoding the value it holds with
 * the schema inside tells.
 */
const insideSecret = ({ ast, input }: SchemaIssue.Composite): SchemaIssue.Issue | undefined => {
  if (!isDeclared(ast, "effect/schema/Redacted") || !Redacted.isRedacted(input)) return undefined
  const inside = Schema.make<Schema.Codec<unknown>>(ast.typeParameters[0]!)
  const result = Schema.decodeUnknownResult(inside)(Redacted.value(input), parseOptions)
  return Result.isFailure(result) ? result.failure.issue : undefined
}

const isSecret = (issue: SchemaIssue.Issue): boolean =>
  (Predicate.isTagged(issue, "Composite") || Predicate.isTagged(issue, "Encoding"))
  && isDeclared(issue.ast, "effect/schema/Redacted")

/** The paths where the issue names a secret. Other members of a union got the same value there. */
const secretPaths = (issue: SchemaIssue.Issue, path: ReadonlyArray<PropertyKey>): ReadonlyArray<string> => {
  if (isSecret(issue)) return [join(path)]
  const inside = ({ issues }: { readonly issues: ReadonlyArray<SchemaIssue.Issue> }) =>
    issues.flatMap((inner) => secretPaths(inner, path))
  return Match.value(issue).pipe(
    Match.tags({
      Pointer: (pointer) => secretPaths(pointer.issue, [...path, ...pointer.path]),
      Encoding: (encoding) => secretPaths(encoding.issue, path),
      Filter: (filter) => secretPaths(filter.issue, path),
      Composite: inside,
      AnyOf: inside
    }),
    Match.orElse(() => [])
  )
}

const openTag = (root: Node, draft: unknown, path: string): OpenTag | undefined => {
  const node = lookup(root, path, draft)
  if (node?.type !== "union" || node.leaf !== undefined || node.tag === undefined) return undefined
  const tagPath = child(path, "_tag")
  const value = get(draft, tagPath)
  const { options } = node.tag
  return options.some((option) => option === value) ? undefined : { path: tagPath, value, options }
}

const tagMessage = ({ options, value }: OpenTag): IssueText =>
  value === undefined
    ? say("validation.empty")
    : say("validation.not_a_valid", { type: "select", message: options.join(", ") })

const listAt = (context: Context, path: ReadonlyArray<PropertyKey>): ArrayNode | undefined => {
  const node = context.nodeAt(join(path))
  return node?.type === "array" ? node : undefined
}

/** A list that can grow and lacks some rows. Effect reports each of them on the path it would have. */
const missingRows = (
  path: ReadonlyArray<PropertyKey>,
  context: Context
): { readonly list: ReadonlyArray<PropertyKey>; readonly length: number; readonly rows: RowsText } | undefined => {
  const around = path.slice(0, -1)
  const inList = listAt(context, around)?.rest !== undefined
  const [list, length] = inList ? [around, context.rowsAt(join(around))] : [path, 0]
  const node = listAt(context, list)
  if (node?.rest === undefined) return undefined
  const required = node.elements.filter(({ optionalKey }) => !optionalKey).length
  return { list, length, rows: tooFewRows(Math.max(1, required), length) }
}

const collect = (
  issue: SchemaIssue.Issue,
  path: ReadonlyArray<PropertyKey>,
  override: IssueText | undefined,
  context: Context
): Array<ValidationIssue> => {
  // A secret is one value: whatever fails inside it belongs to its own path, and no message shows it, also
  // when another member of a union got the same value.
  const around = context.secret ? undefined : context.secretAround(join(path))
  if (around !== undefined) {
    return collect(issue, path, override, { ...context, secret: true }).map((error) => ({ ...error, path: around }))
  }
  const text: IssueText | undefined = override ?? written(issue, context.translation)
  return Match.value(issue).pipe(
    Match.tags({
      Pointer: (pointer) => collect(pointer.issue, [...path, ...pointer.path], text, context),
      Encoding: (encoding) => collect(encoding.issue, path, text, { ...context, translation: {} }),
      Composite: (composite) => {
        const inside = insideSecret(composite)
        const issues = inside === undefined ? composite.issues : [inside]
        return issues.flatMap((inner) => collect(inner, path, text, context))
      },
      Filter: (filter) =>
        collect(filter.issue, path, text ?? checkMessage(filter, context), {
          ...context,
          translation: translationIn(filter.filter.annotations)
        }),
      AnyOf: (anyOf): Array<ValidationIssue> => {
        // No errors inside: no branch applied, so what is wrong is the tag.
        const tag = anyOf.issues.length === 0 ? context.openTagAt(join(path)) : undefined
        if (tag !== undefined) return [{ path: tag.path, ...(text ?? tagMessage(tag)) }]
        if (text !== undefined) return [{ path: join(path), ...text }]
        const pending = pendingMessage(anyOf.input)
        if (pending !== undefined) return [{ path: join(path), ...pending }]
        const options = optionsOf(anyOf.ast)
        if (options !== undefined) {
          return [{ path: join(path), ...say("validation.not_a_valid", { type: "select", message: options.join(", ") }) }]
        }
        if (anyOf.issues.length > 0) return anyOf.issues.flatMap((inner) => collect(inner, path, undefined, context))
        const node = context.nodeAt(join(path))
        if (node?.type !== "number") return [{ path: join(path), ...say("validation.not_a_valid") }]
        // A union with a `RedactedFromValue` fails here with no issue inside, so only its schema says it is secret.
        const secret = context.secret || holdsSecret(node.ast)
        const actualValue = shown(anyOf.input, { ...context, secret })
        return [{ path: join(path), ...say("validation.number.expected", { actualValue }) }]
      }
    }),
    Match.tag("MissingKey", (leaf) => {
      const missing = missingRows(path, context)
      if (missing === undefined) return [{ path: join(path), ...(text ?? leafMessage(leaf, join(path), context)) }]
      // One message for the list, however many rows it lacks.
      if (missing.list !== path && path.at(-1) !== missing.length) return []
      return [{ path: join(missing.list), ...(text ?? { ...say("validation.empty"), rows: missing.rows }) }]
    }),
    Match.orElse((leaf) => [{ path: join(path), ...(text ?? leafMessage(leaf, join(path), context)) }])
  )
}

/**
 * Decodes drafts of `schema`: the value on success, otherwise language-independent issues formatted on read.
 */
export const issuesFor = <T, E>(
  schema: Schema.Codec<T, E>
): (draft: unknown) => Result.Result<T, ReadonlyArray<ValidationIssue>> => {
  const root = describe(schema)
  const decode = Schema.decodeUnknownResult(schema)
  return (draft) => {
    const result = decode(candidate(root, draft), parseOptions)
    if (Result.isSuccess(result)) return Result.succeed(result.success)
    const issue = result.failure.issue
    const secrets = new Set(secretPaths(issue, []))
    const context: Context = {
      nodeAt: (path) => lookup(root, path, draft),
      openTagAt: (path) => openTag(root, draft, path),
      rowsAt: (path) => {
        const held = get(draft, path)
        return Array.isArray(held) ? held.length : 0
      },
      secret: false,
      secretAround: (path) => around(path).find((outer) => secrets.has(outer)),
      translation: {}
    }
    return Result.fail(collect(issue, [], undefined, context))
  }
}

/**
 * Decodes drafts of `schema`: the value on success, otherwise every error with its path and a message
 * from `trans`, or in English.
 */
export const validatorFor = <T, E>(
  schema: Schema.Codec<T, E>,
  trans?: TransInput
): (draft: unknown) => Result.Result<T, ReadonlyArray<FieldError>> => {
  const validate = issuesFor(schema)
  const format = resolveTrans(trans)
  return (draft) => Result.mapError(validate(draft), (issues) => issues.map((issue) => formatIssue(issue, format)))
}
