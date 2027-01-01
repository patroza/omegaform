import { type Spec } from "./form.ts";
import type { AnswerOf, InitialOf, ValueOf } from "./types.ts";
type FollowOf<F> = (result: AnswerOf<F>, sent: ValueOf<F>) => InitialOf<F> | undefined;
/**
 * Takes a changed `initial`. While something is unsaved, all of the form waits, also the fields nobody touched: it
 * takes the newest `initial` only after a save, a reset or undoing the edit. So a new revision number never stands
 * under an old text, and a save can't overwrite what somebody else changed.
 *
 * With a function it also starts from what `save` answered: it gets the answer and what was sent, and gives the new
 * `initial`, or `undefined` when the answer doesn't have it.
 */
export declare const withFollowInitial: {
    <F extends {
        readonly form: Spec;
    }>(form: F, follow?: FollowOf<F>): F;
    (): <F extends {
        readonly form: Spec;
    }>(form: F) => F;
    <F extends {
        readonly form: Spec;
    }>(follow: FollowOf<F>): (form: F) => F;
};
export {};
