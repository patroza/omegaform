import { around } from "./around.ts"
import { asks, isDirty, type Model, type Session, type Step } from "./form.ts"
import { isRefused, isSaving } from "./saving.ts"

export interface LeavingOptions<S extends Session, P, Rp> {
  readonly restart: Step<S, P, Rp, undefined>
  /** `false` for a form with nothing to lose. */
  readonly asks?: (props: P) => boolean
}

/** Tells the `Leaving` above the form what isn't saved, and starts again when people discard it. */
export const leavingWith = <S extends Session, P, Rp>(
  { asks: isAsked = () => true, restart }: LeavingOptions<S, P, Rp>
) => {
  const discarded: Step<S, P, Rp, undefined> = (model, value, around) =>
    isAsked(around.props) ? restart(model, value, around) : { model }
  return {
    leaving: {
      ...around.leaving,
      report: (model: Model<S>, props: P, id: (name: string) => string) => {
        const isHeld = isAsked(props)
        return {
          form: id("form"),
          dirty: isHeld && isDirty(model),
          saving: isHeld && isSaving(model),
          refused: isHeld && isRefused(model)
        }
      },
      onChange: () => asks(discarded)
    }
  }
}
