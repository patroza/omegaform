import type { Schema } from "effect"
import type { At, Path } from "./core/path.ts"
import type { Initial } from "./core/shape.ts"
import type { TransInput } from "./core/trans.ts"
import type { Classes } from "./ui/classes.ts"
import type { Made, SaveWith } from "./ui/form.ts"
import type { AnyRenderer, Overrides, Wrapper } from "./ui/renderer.ts"
import {
  type ErrorsPart,
  type MadeSmall,
  smallFormFor,
  type SmallFormOptions,
  smallInputFor,
  SmallMessage,
  type SmallParts,
  type SmallSetup,
  type StatusPart
} from "./ui/small.ts"
import { wrapperWith } from "./ui/wrapper.ts"

const componentsFor = <const Name extends string, T, E, A, R, Reg, P extends SmallParts>(
  name: Name,
  schema: Schema.Codec<T, E>,
  registry: Reg & SmallSetup<P>["inputs"],
  setup: SmallSetup<P>,
  options: SmallFormOptions<T, A, R>
) => {
  const { classes, parts, wrapper } = setup
  const made = smallFormFor(name, schema, options, setup)
  // SAFETY: fields, `Errors` and `Status` only read what the form shares, the same with any parts and in both forms.
  const read: MadeSmall<Name, T, E, A, R> = made as never
  // SAFETY: as above.
  const full: Made<Name, T, E, A, R> = made as never
  return {
    /** The schema given to `make`. */
    schema,
    /** The form. Its `view` receives the parts to attach to your markup, as the one of `OmegaForm.make`. */
    Form: made.Form,
    /** The message that writes a field from another component, as the one of `OmegaForm.make`. */
    write: <const K extends string = Path<E>>(path: K & Path<E>, value: Initial<At<E, K>>) =>
      SmallMessage.ChangedField({ path, value }),
    /** One field, with its label, hint, tip and error. A type or a `kind` whose input isn't named doesn't compile. */
    Input: smallInputFor(name, read, registry, wrapper, classes),
    ...(parts.errors && { Errors: parts.errors.errors(name, full, classes) }),
    ...(parts.status && { Status: parts.status.status(name, full, classes) })
  }
}

type Every<Name extends string, T, E, A, R, Reg, P extends SmallParts> = ReturnType<
  typeof componentsFor<Name, T, E, A, R, Reg, P>
>

/** What `make` of a small form returns: `Errors` and `Status` only when they are named. */
export type SmallComponents<Name extends string, T, E, A, R, Reg, P extends SmallParts> =
  & Omit<Every<Name, T, E, A, R, Reg, P>, "Errors" | "Status">
  & (P extends { readonly errors: ErrorsPart }
    ? { readonly Errors: NonNullable<Every<Name, T, E, A, R, Reg, P>["Errors"]> }
    : unknown)
  & (P extends { readonly status: StatusPart }
    ? { readonly Status: NonNullable<Every<Name, T, E, A, R, Reg, P>["Status"]> }
    : unknown)

type MakeOptions = {
  /** Where `trans` looks for labels first: with `"signup"`, the label for `name` is `signup.fields.name`. */
  readonly i18nNamespace?: string
}

export interface SmallMake<Reg, P extends SmallParts> {
  /**
   * Creates the components for a form that saves on its own, as `OmegaForm.make`. It throws when the schema needs a
   * part that isn't named, and says which one.
   */
  <const Name extends string, T, E, A, R>(
    name: Name,
    schema: Schema.Codec<T, E>,
    options: MakeOptions & { readonly save: SaveWith<T, A, R> }
  ): SmallComponents<Name, T, E, A, R, Reg, P>
  /** Creates the components for a form that only validates: `Submitted` receives the decoded value. */
  <const Name extends string, T, E>(
    name: Name,
    schema: Schema.Codec<T, E>,
    options?: MakeOptions & { readonly save?: undefined }
  ): SmallComponents<Name, T, E, T, never, Reg, P>
}

type SmallOptions<I> = SmallParts & {
  /** The controls by `kind`: those of `OmegaForm.part`, or your own. */
  readonly inputs: I & Overrides<I>
  /** Renders the markup around each control: label, hint, error and tip. */
  readonly wrapper?: Wrapper
  /** CSS classes by part, such as `{ label: "font-medium" }`. A custom `wrapper` doesn't get them. */
  readonly classes?: Classes
  /** Translations: messages by key, or an i18n library function. Omitted keys stay in English. */
  readonly trans?: TransInput
}

/** The settings that small forms share. */
export interface SmallBase<Reg, P extends SmallParts> {
  readonly make: SmallMake<Reg, P>
}

/**
 * Creates the settings of forms that load only the parts they name, for a page where every kilobyte counts, such as a
 * contact form. A form is written and used as one of `OmegaForm.init`: when it outgrows its parts, only this call
 * changes.
 *
 * Write `OmegaForm.part.text` in full: after `const { part } = OmegaForm` a bundler keeps every part.
 *
 * @example
 * ```ts
 * const form = OmegaForm.small({
 *   inputs: { string: OmegaForm.part.text, email: OmegaForm.part.email, textarea: OmegaForm.part.textarea },
 *   status: OmegaForm.part.status
 * })
 *
 * const ContactForm = form.make("ContactForm", Contact, { save: (contact) => SendContact.make({ contact }) })
 * ```
 */
export const small = <const I extends Readonly<Record<string, AnyRenderer>>, const P extends SmallParts>({
  classes = {},
  inputs,
  trans,
  wrapper = wrapperWith(classes),
  ...parts
}: P & SmallOptions<I>): SmallBase<I, P> => {
  // SAFETY: what is left of the options once the others are taken are the parts.
  const setup: SmallSetup<P> = { inputs, parts: parts as never, wrapper, classes, trans }
  const make = <const Name extends string, T, E, A, R>(
    name: Name,
    schema: Schema.Codec<T, E>,
    options: SmallFormOptions<T, A, R> = {}
  ) => componentsFor(name, schema, inputs, setup, options)
  // SAFETY: `Errors` and `Status` are there when `P` has their parts.
  return { make: make as never }
}
