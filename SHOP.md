# The branch `shop`

`@omega-effect/form` 0.5.1 with what our app uses and the original lacks. It is only for our own build: nothing is merged
from here. Each part has a branch of its own, as a draft for the original.

| Branch | What |
|---|---|
| `feat/follow-initial` | `followInitial`, and `start` on the `Field` of a renderer |
| `feat/unfilled-rows` | `unfilledRows`, also in `OmegaForm.read` |
| `feat/is-refused` | `isRefused` in the `view` of `Form` |
| `feat/bare` | `OmegaForm.bare`, with `refactor/inputs-apart` |
| `feat/base-types` | the types `AnyRenderer`, `Builtins` and `Merge` have a name outside |
| `fix/leaving-state` | the server sends the state of what is under `Leaving` |
| `feat/no-secret-state` | the server sends no state of a form with a secret in it |

Only here: `TextInputs` is exported too, and `test/ui/joined.test.ts`.

Not here any more: everything the original has taken, and `OmegaForm.Unsaved`, which only tests of the app used.

## How the parts were joined

- **`src/init.ts`**: `unfilledRows` and `followInitial` are options of `make`, also in `bare`.
- **`src/ui/form.ts`**: both are among the `FormOptions`. Discarding in `Leaving` uses `startAgain`, as a reset does.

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

In the app, with version 0.5.1 of the package, copy `/tmp/omegaform-patch/patch` to
`patches/@omega-effect__form@0.5.1.patch` and run `pnpm install`.

Lines where only blanks differ stay as they were published. The README, the skill and `package.json` aren't in the patch.
