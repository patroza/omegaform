import { Predicate } from "effect"
import { dual } from "effect/Function"

/**
 * `dual` for a function of a form and a path. With the form alone, it is bound to that form and takes the rest later.
 */
export const bindable = <Form, Rest extends readonly [path: string, ...ReadonlyArray<unknown>], A>(
  body: (form: Form, ...rest: Rest) => A
) =>
  dual(
    (args) => !Predicate.isString(args[0]),
    (form: Form, ...rest: Rest) => {
      const bound = (...later: Rest) => body(form, ...later)
      return rest.length === 0 ? bound : bound(...rest)
    }
  )
