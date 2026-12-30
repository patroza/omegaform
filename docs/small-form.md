# The small form

`OmegaForm.make` gives you a complete form, and every page that uses it downloads all of it. A page that people open first, such as a sign-up or a contact page, may need only a part. For these pages there is a small form. It uses the same schema, the same typed paths and the same draft, and you add only the features the page uses.

A page with one text field downloads about 3.5 kB (gzip) for the small form, and about 8 kB with every feature. The complete form adds about 50 kB. Use the small form where the size counts and you draw the fields yourself. For everything else use `OmegaForm`: it draws the fields with their labels and errors, and announces the state for you.

## Example

```ts
import { Schema } from "effect"
import { make, root } from "@omega-effect/form/core"
import { field } from "@omega-effect/form/field"
import { frame } from "@omega-effect/form/frame"
import { saving, submit } from "@omega-effect/form/saving"
import { english } from "@omega-effect/form/words"

const Signup = Schema.Struct({ name: Schema.NonEmptyString, email: Schema.NonEmptyString })

const SignupForm = make("SignupForm", Signup, saving((signup) => SaveSignup.make({ signup })))

// Inside an Effect UI component view:
SignupForm.Form(h, {
  props: { initial: { name: "Ada" } },
  view: ({ form }) => {
    const name = field(form, "name")
    const email = field(form, "email")
    return root(form)(h.form).children(
      frame(h, name, { label: "Name", words: english }, (described) => name.control(h.input.attrs(described))),
      frame(h, email, { label: "Email", words: english }, (described) => email.control(h.input.attrs(described))),
      submit(form)(h.button).children("Sign up")
    )
  }
})
```

## Features

Each feature has an import path of its own. A plug-in goes to `make`. The others are functions for the view, and a page that doesn't import one doesn't download it.

| Import | Give to `make` | Use in the view |
| --- | --- | --- |
| `core` | | `make`, and `root` for the `<form>` |
| `field`, `checkbox`, `choice`, `number` | | One field, for markup of your own |
| `frame` | | The label, the hint and the error of a field |
| `list` | | `errors`, a list with a link to each wrong field |
| `rows` | | The rows of a list |
| `union` | | The choice of a branch, and its field |
| `kept` | | Draws a field again only when it changes |
| `words`, `translate` | | The texts of the errors, in English or your own |
| `saving` | `saving(command)` | `submit`, `isSaving` |
| `reset` | | `reset` |
| `blur` | | `checked`, for errors when people leave a field |
| `defaults` | `defaults` | |
| `ids` | `ids((path) => ...)` | |
| `leaving` | `leaving` | `Leaving`, the question before unsaved changes are lost |
| `travel` | `travel` | |

`submit` and `isSaving` take only a form that has `saving`: without it, the code does not compile. TypeScript can't see what is around a form, so a form inside `Leaving` without its plug-in stops, and the error names the plug-in.

## Forms from the server

A form drawn on the server sends its state to the browser with the page. If the draft holds dates or other values that JSON can't say, add `travel`.

A small form does not send secrets. If the form starts with a value for a `Redacted`, it stops. The error names the field, never the value. A secret that starts empty is fine.
