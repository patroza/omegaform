import { Result, type Schema, type SchemaAST as AST } from "effect"
import type { TransInput } from "../core/trans.ts"
import { formatIssue } from "../core/messages.ts"
import { resolveTrans } from "../core/trans.ts"
import { segments } from "../core/path.ts"
import { writeBranch } from "./branch.ts"
import { checkFor } from "./check.ts"
import { start, write as plain } from "./draft.ts"
import { issueOf } from "./messages.ts"

type Part = { readonly ast: AST.AST }
export const issuesFor = <T, E>(schema: Schema.Codec<T, E>) => (draft: unknown) =>
  Result.mapError(checkFor(schema)(draft), (all) => all.map((one) => issueOf(one, schema.ast, draft)))
export const validatorFor = <T, E>(schema: Schema.Codec<T, E>, trans?: TransInput) => (draft: unknown) =>
  Result.mapError(issuesFor(schema)(draft), (all) => all.map((one) => formatIssue(one, resolveTrans(trans))))
export const initDraft = ({ ast }: Part, initial?: unknown) => start(ast, initial)
export const write = ({ ast }: Part, draft: unknown, path: string, value: unknown) =>
  segments(path).at(-1) === "_tag" ? writeBranch(ast, draft, path, value) : plain(ast, draft, path, value)
export const clear = (root: Part, draft: unknown, path: string) => write(root, draft, path, undefined)
export type { FieldError } from "../core/check.ts"
