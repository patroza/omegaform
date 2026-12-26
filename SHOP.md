# The branch `shop`

One build with all our parts, on top of 0.1.2. It is only for our own build: nothing is merged from here.

## What is in it

| Branch | What |
|---|---|
| `form/draw-posted` | forms without JavaScript, with `form/method-post` |
| `page-texts` | the language from the app, with `make-and-extend` |
| `fix/write-one-field` | `write` on a form with one field |
| `feat/leaving-unsaved` | `Leaving` and `Unsaved` |
| `feat/schema-message-keys` | messages of a schema, by `key` |
| `refactor/inputs-apart` | a field doesn't bring every input |
| `feat/unfilled-rows` | `unfilledRows: "leaveOut"` |
| `fix/pure-annotations` | marks for the bundler, only inserted |
| `feat/bare` | a base with only the text inputs, without `AutoGen` |

Only here:

- The types `AnyRenderer`, `Base`, `Builtins`, `Merge` and `TextInputs` are exported, so an app can write down its base.
- `OmegaForm.read` leaves out unfilled rows when the form does.
- `OmegaForm.read` keeps the rows after a new one left blank. This is a repair for `form/draw-posted`.
- `test/ui/joined.test.ts`.

## How the conflicts were joined

The same repair is due on a branch once the other one is merged in the original.

- **`form/draw-posted` with `page-texts`**, `src/ui/form.ts`: `share` takes `props`, with `from` and `trans` in it, and `reads`. In `SKILL.md` both lines stay, *Without JavaScript* and the new *Languages*.
- **`Leaving` with `page-texts`**, `src/ui/form.ts`: **git finds no conflict**, but leaves two `reads` in one object, and the second drops the language. One block:

  ```ts
  reads: {
    ...(page?.reads ?? {}) as PageTexts["reads"],
    leaving: { … }
  }
  ```

- **`feat/unfilled-rows` with `page-texts`**, `src/ui/form.ts` and `src/init.ts`: `unfilledRows` is one more of the `FormOptions`.

- **`feat/bare` with `form/draw-posted` and `feat/unfilled-rows`**, `src/init.ts`: `schema` and `unfilledRows` are among
  the parts every form has.

## Pack it

Here, with nothing uncommitted:

```sh
head=$(git rev-parse --short=10 HEAD)
pnpm pack --out "$HOME/.cache/omegaform-trial/shop-$head.tgz"
```

In the app, with the published version this branch starts from:

```sh
pnpm patch @omega-effect/form@0.1.2 --edit-dir /tmp/omegaform-patch
# Empty it first, or files that no longer exist stay.
rm -r /tmp/omegaform-patch/dist/package
tar xzf "$HOME/.cache/omegaform-trial/shop-<head>.tgz" -C /tmp/omegaform-patch --strip-components=1
pnpm patch-commit /tmp/omegaform-patch
```
