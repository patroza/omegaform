import { noMakeInView } from "../../src/oxlint/rules/no-make-in-view.ts"
import { requireStatusWithSave } from "../../src/oxlint/rules/require-status-with-save.ts"
import { wrapperComplete } from "../../src/oxlint/rules/wrapper-complete.ts"
import { tester } from "./tester.ts"

// Item 24: declarationOf must not crash when a shadowed variable is declared only in another function
tester.run("no-make-in-view (review regressions)", noMakeInView, {
  valid: [
    `import * as Form from "@omega-effect/form/Form"
function one() { const draw = () => 0; return draw() }
function two(draw) { return draw() }`
  ],
  invalid: [
    // Smaller 1a: aliased named import of make
    {
      code: `import { make as build } from "@omega-effect/form/Form"
const Page = { view: (h) => build("A", S) }`,
      errors: [{ messageId: "inView" }]
    }
  ]
})

// Item 25: wrapper-complete must not report unrelated router.withWrapper calls
tester.run("wrapper-complete (review regressions)", wrapperComplete, {
  valid: [
    `router.withWrapper((node) => node)`,
    `import * as Form from "@omega-effect/form/Form"
router.withWrapper((node) => node)`
  ],
  invalid: [
    {
      code: `import * as Form from "@omega-effect/form/Form"
Form.withWrapper(A, (h, field, control) => h.div(control))`,
      errors: [{ messageId: "incomplete" }]
    }
  ]
})

// Smaller 1b: require-status-with-save catches standalone pipe(Form.make(...), Form.withSave(save))
tester.run("require-status-with-save (review regressions)", requireStatusWithSave, {
  valid: [
    `import { pipe } from "effect"
import * as Feedback from "@omega-effect/form/Feedback"
import * as Form from "@omega-effect/form/Form"
import * as Messages from "@omega-effect/form/Messages"
const A = pipe(Form.make("A", S), Form.withMessages(Messages.english), Form.withSave(save))
const Page = { view: (h) => A(h, { view: ({ root, submit }) => root(h.form).children(submit(h.button), Feedback.status(A)) }) }`
  ],
  invalid: [
    {
      code: `import { pipe } from "effect"
import * as Form from "@omega-effect/form/Form"
import * as Messages from "@omega-effect/form/Messages"
const A = pipe(Form.make("A", S), Form.withMessages(Messages.english), Form.withSave(save))
const Page = { view: (h) => A(h, { view: ({ root, submit }) => root(h.form).children(submit(h.button)) }) }`,
      errors: [{ messageId: "missing" }]
    }
  ]
})
