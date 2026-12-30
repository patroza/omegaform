// What a form adds to a page: `pnpm build && node bench/size.ts`. The same page is bundled without a form and with each
// one, by Vite with its defaults, and the difference is what people download for it, gzipped. `later` is loaded only
// when a form draws the input that needs it.
import { createRequire } from "node:module"
import { gzipSync } from "node:zlib"
import { build, type Rolldown } from "vite"

const root = new URL("..", import.meta.url).pathname
const { resolve } = createRequire(import.meta.url)

const page = (declarations: string, content: string) => `
import { Schema } from "effect"
import { BrowserHost, Html } from "effect/ui/html"
import { OmegaForm } from "form"
${declarations}
const Page = Html.component({ name: "Page", model: Schema.Null, message: Schema.Unknown }).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) => ${content}
})
export const run = (element) => BrowserHost.mountEffect(Page, {}, element)`

const text = `const schema = Schema.Struct({
  name: Schema.NonEmptyString, email: Schema.String.check(Schema.isMinLength(3)), message: Schema.NonEmptyString
})`
const every = `const schema = Schema.Struct({
  name: Schema.NonEmptyString, guests: Schema.Finite, news: Schema.Boolean, plan: Schema.Literals(["Free", "Pro"]),
  topics: Schema.Array(Schema.Literals(["Billing", "Bugs"])), born: Schema.DateFromString,
  people: Schema.Array(Schema.Struct({ name: Schema.NonEmptyString }))
})`

const form = (fields: ReadonlyArray<string>, extra = "") =>
  `Example.Form(h, { view: ({ array, root, submit }) => root(h.form).children(
    ${fields.map((field) => `Example.Input(h, "${field}")`).join(", ")}, ${extra} submit(h.button).children("Send")
  ) })`

const textForm = form(["name", "email", "message"])
const everyForm = form(
  ["name", "guests", "news", "plan", "topics", "born"],
  `array("people").rows.map((row) => row.root(h.fieldset).children(Example.Input(h, \`\${row.path}.name\`))),
   Example.Errors(h), Example.Status(h),`
)

const small = (options: string) => `const Example = OmegaForm.small({ ${options} }).make("Example", schema)`
const full = `const Example = OmegaForm.make("Example", schema)`
const part = "OmegaForm.part"
const inputs = ["checkbox", "radio", "checkboxes", "date", "number"]
  .map((name) => `${name === "checkbox" ? "boolean" : name}: ${part}.${name}`)

const pages = {
  "no form": page(`${text}\nexport { schema }`, "h.form(h.input)"),
  "text fields, make": page(`${text}\n${full}`, textForm),
  "text fields, small": page(`${text}\n${small(`inputs: { string: ${part}.text }`)}`, textForm),
  "… with number": page(`${text}\n${small(`inputs: { string: ${part}.text, number: ${part}.number }`)}`, textForm),
  "… with radio": page(`${text}\n${small(`inputs: { string: ${part}.text, radio: ${part}.radio }`)}`, textForm),
  "… with errors": page(`${text}\n${small(`inputs: { string: ${part}.text }, errors: ${part}.errors`)}`, textForm),
  "… with status": page(`${text}\n${small(`inputs: { string: ${part}.text }, status: ${part}.status`)}`, textForm),
  "… with fields": page(`${text}\n${small(`inputs: { string: ${part}.text }, fields: ${part}.fields`)}`, textForm),
  "… with rows": page(`${text}\n${small(`inputs: { string: ${part}.text }, rows: ${part}.rows`)}`, textForm),
  "every type, make": page(`${every}\n${full}`, everyForm),
  "every type, small": page(
    `${every}\n${small(`inputs: { string: ${part}.text, ${inputs.join(", ")} },
      errors: ${part}.errors, status: ${part}.status, rows: ${part}.rows`)}`,
    everyForm
  )
}

const entry = "\0entry"

const chunksOf = async (code: string): Promise<ReadonlyArray<Rolldown.OutputChunk>> => {
  const built = await build({
    root,
    configFile: false,
    logLevel: "error",
    build: { write: false, rolldownOptions: { input: "entry", preserveEntrySignatures: "strict" } },
    plugins: [{
      name: "entry",
      enforce: "pre",
      resolveId: (id, importer) => {
        if (id === "entry") return entry
        if (id === "form") return `${root}dist/package/index.js`
        return importer === entry ? resolve(id) : undefined
      },
      load: (id) => id === entry ? code : undefined
    }]
  })
  return [built].flat().flatMap((result) => "output" in result ? result.output : []).filter((file) => file.type === "chunk")
}

const sizeOf = (chunks: ReadonlyArray<Rolldown.OutputChunk>) =>
  chunks.reduce((total, { code }) => total + gzipSync(code).length, 0)

const measure = async (code: string) => {
  const chunks = await chunksOf(code)
  const start = new Set<string>()
  const follow = (name: string): void => {
    if (start.has(name)) return
    start.add(name)
    chunks.find(({ fileName }) => fileName === name)?.imports.forEach(follow)
  }
  chunks.filter(({ isEntry }) => isEntry).forEach(({ fileName }) => follow(fileName))
  return {
    start: sizeOf(chunks.filter(({ fileName }) => start.has(fileName))),
    later: sizeOf(chunks.filter(({ fileName }) => !start.has(fileName)))
  }
}

const base = await measure(pages["no form"])
console.log(`The page without a form: ${base.start} B`)
for (const [name, code] of Object.entries(pages).slice(1)) {
  const { later, start } = await measure(code)
  console.log(`${name.padEnd(20)} +${String(start - base.start).padStart(6)} B${later === 0 ? "" : `, later ${later} B`}`)
}
