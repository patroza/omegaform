import { Predicate, SchemaAST as AST, type SchemaIssue } from "effect"
import { type CheckText, englishText, formatWith, type IssueText, lengthText, say, type Translation, translationIn, type ValidationIssue, written } from "./messages.ts"
import type { Node } from "./meta.ts"
import { child } from "./path.ts"
import { type Knows, lookup, type Words } from "./small.ts"

/** What is wrong, in the library's words where the schema has none of its own. */
const collectWith = (known: ReadonlyArray<Knows>, root: Node) => {
  const leafText = (issue: SchemaIssue.Leaf, path: string): IssueText => {
    if (Predicate.isTagged(issue, "MissingKey")) return say("validation.empty")
    if (Predicate.isTagged(issue, "InvalidType")) {
      const { ast, input } = issue
      if (input === undefined || AST.isString(ast)) return say("validation.empty")
      if (AST.isBoolean(ast)) return say("validation.not_a_valid", { type: "boolean" })
      if (AST.isNumber(ast)) return expected(input)
    }
    const node = Predicate.isTagged(issue, "InvalidValue") ? lookup(root, path) : undefined
    return say(node?.type === "string" && node.format === "email" ? "validation.email.invalid" : "validation.not_a_valid")
  }
  const expected = (input: unknown) =>
    known.find((one) => one.expected !== undefined)?.expected?.(input) ?? say("validation.not_a_valid")
  const checked: CheckText = (issue) =>
    known.reduce<IssueText | undefined>((found, { check }) => found ?? check?.(issue), lengthText(issue))
  const collect = (
    issue: SchemaIssue.Issue,
    path: string,
    override: IssueText | undefined,
    translation: Translation
  ): ReadonlyArray<ValidationIssue> => {
    const text = override ?? written(issue, translation)
    if (Predicate.isTagged(issue, "Pointer")) {
      return collect(issue.issue, issue.path.map(String).reduce(child, path), text, translation)
    }
    if (Predicate.isTagged(issue, "Encoding")) return collect(issue.issue, path, text, {})
    if (Predicate.isTagged(issue, "Composite")) {
      return issue.issues.flatMap((inner) => collect(inner, path, text, translation))
    }
    if (Predicate.isTagged(issue, "Filter")) {
      return collect(issue.issue, path, text ?? checked(issue), translationIn(issue.filter.annotations))
    }
    if (text !== undefined) return [{ path, ...text }]
    if (!Predicate.isTagged(issue, "AnyOf")) return [{ path, ...leafText(issue, path) }]
    const { types } = issue.ast
    if (types.every(AST.isLiteral)) {
      const message = types.map(({ literal }) => literal).join(", ")
      return [{ path, ...say("validation.not_a_valid", { type: "select", message }) }]
    }
    if (issue.issues.length > 0) return issue.issues.flatMap((inner) => collect(inner, path, undefined, translation))
    const isNumber = lookup(root, path)?.type === "number"
    return [{ path, ...(isNumber ? expected(issue.input) : say("validation.not_a_valid")) }]
  }
  return (issue: SchemaIssue.Issue) => collect(issue, "", undefined, {})
}

export const libraryWords = (known: ReadonlyArray<Knows>): Words => ({
  collect: (root) => collectWith(known, root),
  format: formatWith(Object.assign({}, englishText, ...known.map(({ english }) => english)))
})
