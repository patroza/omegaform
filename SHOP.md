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
| `feat/follow-initial` | `followInitial`: a form with nothing unsaved takes a new `initial`, or the answer of its save |
| `feat/is-refused` | `isRefused` in the `view` of `Form` |

Only here:

- The types `AnyRenderer`, `Base`, `Builtins`, `Merge` and `TextInputs` are exported, so an app can write down its base.
- `OmegaForm.read` leaves out unfilled rows when the form does, also the ones its rule names.
- The server doesn't send the state of a form whose draft holds a `Date`, as before `form/draw-posted`: a test of the app
  asks for it. The browser then starts such a form from its props. In `form/draw-posted` a date is sent and comes back
  as it was, so this can go once that test allows it.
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

- **`feat/follow-initial` with `Leaving`**, `src/ui/form.ts`: `ClickedReset` and `DiscardedChanges` both use `startAgain`,
  so people who discard get the newest `initial`, and `restarted` counts `starts` up and ends `typing` for both. With `page-texts`, `feat/unfilled-rows` and `feat/bare`:
  `followInitial` is one more of the `FormOptions`.

## Pack it

Here, with nothing uncommitted:

```sh
head=$(git rev-parse --short=10 HEAD)
pnpm pack --out "$HOME/.cache/omegaform-trial/shop-$head.tgz"
```

Then the patch, into a folder that doesn't exist yet:

```sh
scripts/make-patch.sh "$HOME/.cache/omegaform-trial/shop-$head.tgz" /tmp/omegaform-patch
```

In the app, with version 0.1.2 of the package, copy `/tmp/omegaform-patch/patch` to
`patches/@omega-effect__form@0.1.2.patch` and run `pnpm install`.

Lines where only blanks differ stay as they were published. The README and the skill aren't in the patch, nor is
`package.json`: it has to stay the published one, apart from its scripts.
