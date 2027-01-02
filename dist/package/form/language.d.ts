import type { Component } from "effect/ui";
import { type Messages } from "./dictionary.ts";
/** Goes over the texts it is put on: the `trans` in the props of a form. */
export declare const fromProps: Messages;
type IsReadable<P> = P extends Component.SharedKey.Selecting<infer _> ? false : [Component.Shared.Of<P>] extends [never] ? false : true;
export type Readable<P> = false extends IsReadable<P> ? "This shares nothing, or asks each reader which member to read" : unknown;
/**
 * Messages from what a provider of the app shares, such as the language people chose. When it changes, so do the labels
 * and the errors on the page, and what people typed stays. The form then has to be under that provider.
 *
 * **Example** (The language of the app)
 *
 * ```ts
 * const messages = Messages.fromShared(Language, ({ code }) => code === "it" ? italian : undefined).pipe(
 *   Messages.orElse(Messages.english)
 * )
 * ```
 *
 * @category constructors
 */
export declare const fromShared: <P extends Component.Shared.Provider>(provider: P & Readable<P>, messages: (shared: Component.Shared.Value<P>) => Messages | undefined) => Messages<Component.Shared.Of<P>>;
export {};
