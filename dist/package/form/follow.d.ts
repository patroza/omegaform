import { type Spec } from "./form.ts";
import type { AnswerOf, InitialOf, ValueOf } from "./types.ts";
type FollowOf<F> = (result: AnswerOf<F>, sent: ValueOf<F>) => InitialOf<F> | undefined;
interface Options {
    /**
     * The answer of a save also takes the place of what people changed while it was sent. Without it, such a change
     * stays, and the form leaves the answer.
     */
    readonly answerWins?: boolean | undefined;
}
/**
 * Takes a changed `initial`. While something is unsaved, all of the form waits, also the fields nobody touched: it
 * takes the newest `initial` only after a save, a reset or undoing the edit. So a new revision number never stands
 * under an old text, and a save can't overwrite what somebody else changed.
 *
 * With a function it also starts from what `save` answered: it gets the answer and what was sent, and gives the new
 * `initial`, or `undefined` when the answer doesn't have it. With `answerWins` it does so also when people changed
 * something while it saved.
 */
export declare const withFollowInitial: {
    <F extends {
        readonly form: Spec;
    }>(form: F, follow?: FollowOf<F>, options?: Options): F;
    (): <F extends {
        readonly form: Spec;
    }>(form: F) => F;
    <F extends {
        readonly form: Spec;
    }>(follow: FollowOf<F>, options?: Options): (form: F) => F;
};
export {};
