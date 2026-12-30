import { Effect, Exit, Predicate, Schema, type SchemaAST as AST } from "effect"
import { get } from "./path.ts"
import { encodedSide } from "./plain.ts"

type Codec = Schema.Codec<unknown, unknown>

const holderOf = (ast: AST.AST) => Schema.Struct({ value: Schema.make<Codec>(ast) })

/** The default the schema declares, on the side a form edits. One that needs a service counts as none. */
const declared = (ast: AST.AST): { readonly value: unknown } | undefined => {
  const constructed = ast.context?.constructorDefault
  if (constructed !== undefined) {
    const made = Effect.runSyncExit(constructed)
    const found = Exit.isSuccess(made) ? Schema.encodeUnknownExit(Schema.make<Codec>(ast))(made.value) : undefined
    if (found !== undefined && Exit.isSuccess(found)) return { value: found.value }
  }
  // A decoding default fills a missing key, so decoding one and encoding the result back finds it.
  const decoded = Schema.decodeUnknownExit(holderOf(ast))({})
  if (!Exit.isSuccess(decoded) || !Object.hasOwn(decoded.value, "value")) return undefined
  const found = Schema.encodeUnknownExit(holderOf(ast))(decoded.value)
  return Exit.isSuccess(found) && Predicate.hasProperty(found.value, "value") ? found.value : undefined
}

/** `given` with the declared defaults of the keys it lacks, at any depth. */
export const withDefaults = (ast: AST.AST, given: unknown): unknown => {
  const end = encodedSide(ast)
  if (!Predicate.isTagged(end, "Objects") || !(given === undefined || Predicate.isObject(given))) return given
  const found = end.propertySignatures.flatMap(({ name, type }) => {
    const isGiven = given !== undefined && Object.hasOwn(given, name)
    const held = isGiven ? { value: get(given, String(name)) } : declared(type)
    // A struct nobody gave may still have defaults inside.
    const value = withDefaults(type, held?.value)
    return held === undefined && value === undefined ? [] : [[name, value] as const]
  })
  return found.length === 0 ? given : { ...given, ...Object.fromEntries(found) }
}
