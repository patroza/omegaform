# The small form

`OmegaForm.make` gives you a complete form, and every page that uses it downloads all of it. A page that people open first, such as a sign-up or a contact page, may need only a part. For these pages there is a small form. It uses the same schema, the same typed paths and the same draft, and you add only the features the page uses.

A page with one text field downloads about 3 kB (gzip) for the small form. With three fields, their errors in English and saving it is about 4.6 kB. The complete form adds about 39 kB. These numbers are for a page that already uses Effect UI components. `pnpm bench:size` measures them.

Use the small form where the size counts. For everything else use `OmegaForm`: it draws a fitting control for each field of the schema and announces the state for you.

## Example

```ts
import { Schema } from "effect"
import * as Field from "@omega-effect/form/Field"
import * as Form from "@omega-effect/form/Form"
import * as Messages from "@omega-effect/form/Messages"

const Contact = Schema.Struct({
  name: Schema.NonEmptyString,
  email: Schema.NonEmptyString,
  message: Schema.NonEmptyString
})

// `SendContact` is a command of your own that fails with `Form.Rejected`.
const ContactForm = Form.make("ContactForm", Contact).pipe(
  Form.withMessages(Messages.english),
  Form.withSave((contact) => SendContact.make({ contact }))
)

// Inside the view of an Effect UI component:
ContactForm(h, {
  view: (form) => {
    const text = Field.textWith(form)
    return Form.root(form)(h.form).children(
      text("name", { label: "Name" }),
      text("email", { label: "Email" }),
      text("message", { label: "Message", control: h.textarea }),
      Form.submit(form)(h.button).children("Send")
    )
  }
})
```

## The form first or last

As in Effect, a function that takes the form and something else works both ways. With the form first you call it in the view. With the form last you can keep the result and use it again:

```ts
Field.text(form, "email", { label: "Email" })

// Defined once, for every form with a text at `email`.
const email = Field.text("email", { label: "Email" })

email(form)
```

`Field.textWith(form)` is for the other case: one form with many fields.

TypeScript refuses a field the form doesn't have, and a text field for a number. For a field defined before its form, the error is where you give it the form.

## Functions

| Function | What it does |
| --- | --- |
| `Form.make` | Makes a form from a name and a schema |
| `Form.withSave` | Runs a command with the checked values, and shows on its field what the server refuses |
| `Form.withMessages` | Gives the texts of the errors |
| `Form.withIds` | Gives the controls ids of your own |
| `Form.withLeaving` | Asks before unsaved changes are lost, inside `Leaving` |
| `Form.root` | The `<form>` element, which every form needs |
| `Form.submit`, `Form.isSaving` | The submit button, and whether the form is saving. Both need `Form.withSave` |
| `Form.errors` | A list of everything that is wrong, with a link to each field |
| `Field.text`, `Field.textWith` | A text field with its label, description and error |
| `Field.make` | One field, for markup of your own |
| `Field.choices` | What people can choose, for a `<select>` |
| `Rows.make` | The rows of a list |
| `Messages.english`, `Messages.translate` | The texts in English, or your own |
| `Posted.make`, `Server.read`, `Server.toJson`, `Enhance.start` | [A form that the server checks](#a-form-that-the-server-checks) |

A form downloads a feature only when it names it. A function that needs a feature takes only a form that has it: without `Form.withSave`, `Form.submit(form)` does not compile. TypeScript can't see what is around a form, so a form inside `Leaving` without `Form.withLeaving` stops, and the error names what is missing.

## Forms from the server

A form drawn on the server sends its state to the browser with the page, as JSON.

A small form does not send secrets. If the form starts with a value for a `Redacted`, it stops. The error names the field, never the value. A secret that starts empty is fine.

## A form that the server checks

A small public form, such as a contact form, a login or a newsletter, often checks nothing while people type: they submit, and then they see what is wrong. The server checks the values in any case. `Posted.make` makes such a form. It takes the same view as `Form.make`, but the browser downloads no schema of the form, no error texts and no code that validates.

```ts
// contact-page.ts: imports only the type of the schema.
import * as Posted from "@omega-effect/form/Posted"
import type { Contact } from "./contact-schema.ts"

const ContactForm = Posted.make<typeof Contact>("ContactForm")

ContactForm(h, {
  props: { answer: h.props.answer },
  view: (form) =>
    Form.root(form)(h.form.attrs({ action: "/contact", "data-failed": "Not sent. Try again." })).children(
      Field.text(form, "email", { label: "Email" }),
      Form.submit(form)(h.button).children("Send")
    )
})
```

The server reads the post with the schema:

```ts
import * as Server from "@omega-effect/form/Server"

const { refuse, result } = Server.read(Contact, await request.formData(), Messages.english)
```

| `result` | A post from the script (`accept: application/json`) | A post from the browser itself |
| --- | --- | --- |
| Success | `{ "to": "/thanks" }` | A redirect with a 303 |
| Failure | `Server.toJson(result.failure)` with a 422 | The page again with a 422, with `answer: result.failure` |

If your service refuses a value that is right for the schema, answer in the same way with `refuse([{ path: "email", message: "We know this address" }])`. An error with an empty `path` is about the whole form. Your app is responsible for the route, the size of a request and the protection against forged posts.

The page starts the script once, for all its forms:

```ts
import * as Enhance from "@omega-effect/form/Enhance"

Enhance.start()
```

The script is about 1 kB and doesn't need Effect, so it also works on a page that only the server draws. Without the script, or before it has loaded, the browser posts the form itself.

### What people notice

- While the form sends, its button is busy and keeps the focus. Another press does nothing. Text that people type meanwhile stays.
- After the answer, the focus goes to the first field with an error. An error stays until the next submit.
- If no answer comes within 30 seconds, or the server answers with something else, the form shows the text in `data-failed`. Without that text, the browser posts the form itself. The first post may have arrived: if saving twice does harm, put a key that works once in a hidden field.
- Without the script, people type a password again after an error.

### What the page can set

- `Posted.make(name, { idOf })` gives the ids of the controls, if links or styles of the page know them.
- `data-error-class` on the form is the class of the errors that the script draws.
- The first control with an error gets an `invalid` event before the focus. A form with steps listens to it and opens the step.
- `Enhance.start()` returns a function that ends the script.

### When to use `Form.make` instead

- Rows that people add. `Server.read` doesn't read lists.
- A question before unsaved changes are lost.
- Errors that disappear as soon as people put them right.

In a page that only the server draws, a field also can't depend on another one before the submit.
