/**
 * Reads the post of a small form and answers it, on the server.
 *
 * **Example** (Reading a post)
 *
 * ```ts
 * const { result } = Server.read(Contact, await request.formData(), Messages.english)
 * ```
 */
import { Predicate, Result, type Schema, type SchemaAST as AST } from "effect"
import { child, remove } from "../core/path.ts"
import { checkWith, encodedSide, fill, secretIn, writeIn } from "../core/plain.ts"
import type { Answer, Refused } from "./internal/answer.ts"
import type { Messages } from "./Messages.ts"

export type { Answer, Refused } from "./internal/answer.ts"

/** The fields of a schema. A list is one field, which no post fills. */
const fieldsIn = (ast: AST.AST, around = ""): ReadonlyArray<readonly [path: string, end: AST.AST]> => {
  const end = encodedSide(ast)
  return Predicate.isTagged(end, "Objects")
    ? end.propertySignatures.flatMap(({ name, type }) => fieldsIn(type, child(around, String(name))))
    : [[around, end]]
}

/** Without what must not go back to the page. */
const withoutSecrets = (ast: AST.AST, values: unknown): unknown => {
  const path = secretIn([ast], values)
  return path === undefined ? values : withoutSecrets(ast, remove(values, path))
}

export interface Read<T> {
  /** The value, or everything that is wrong with it. */
  readonly result: Result.Result<T, Answer>
  /** The answer when your service refuses a value that is right for the schema. */
  readonly refuse: (errors: ReadonlyArray<Refused>) => Answer
}

/**
 * Reads what the browser sent, a `FormData` or a `URLSearchParams`. It looks only for the fields of the schema and
 * ignores any other name.
 */
export const read = <T, E>(
  schema: Schema.Codec<T, E>,
  data: Iterable<readonly [name: string, value: string | File]>,
  messages: Messages
): Read<T> => {
  const { ast } = schema
  const sent = new Map(data)
  const draft = fieldsIn(ast).reduce((draft, [path, end]) => {
    const text = sent.get(path)
    // An unticked box sends nothing.
    if (Predicate.isTagged(end, "Boolean")) return writeIn(ast, draft, path, text === "on" || text === "true")
    // The browser sends the lines of a textarea with `\r\n`, and gives them to the page with `\n`.
    return Predicate.isString(text) ? writeIn(ast, draft, path, text.replaceAll("\r\n", "\n")) : draft
  }, fill(ast, {}))
  const refuse = (errors: ReadonlyArray<Refused>): Answer => ({ values: withoutSecrets(ast, draft), errors })
  return {
    refuse,
    result: Result.mapError(checkWith(schema)(draft), (issues) =>
      refuse(issues.map((issue) => ({ path: issue.path, message: messages(issue) }))))
  }
}

/** What the script of the page needs of an answer. The page still has the values. */
export const toJson = ({ errors }: Answer): string => JSON.stringify({ errors })
