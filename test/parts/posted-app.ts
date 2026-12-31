/** A server with one contact form, in three ways: without a script, with the script alone, and run by Effect UI. */
import { Effect, Redacted, Result } from "effect"
import { HtmlServer } from "effect/ui/html"
import { once } from "node:events"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { text } from "node:stream/consumers"
import { fileURLToPath } from "node:url"
import { build } from "vite"
import * as Messages from "../../src/parts/Messages.ts"
import * as Server from "../../src/parts/Server.ts"
import { ContactPage } from "./posted-page.ts"
import { Contact } from "./posted-schema.ts"

const here = fileURLToPath(new URL(".", import.meta.url))

const scripts = {
  "/script.js": `import * as Enhance from "${here}../../src/parts/Enhance.ts"; Enhance.start()`,
  "/hydrated.js": `
import * as Enhance from "${here}../../src/parts/Enhance.ts"
import { Effect, Layer } from "effect"
import { HtmlHydrate } from "effect/ui/html"
import { ContactPage } from "${here}posted-page.ts"
Enhance.start()
const read = (id) => document.getElementById(id)
Effect.runFork(Layer.launch(HtmlHydrate.hydrate(ContactPage, {}, read("app"), JSON.parse(read("state").textContent))))`
}

const bundle = async (code: string) => {
  const entry = `${here}posted-entry.js`
  const out = await build({
    configFile: false,
    logLevel: "error",
    root: here,
    build: { write: false, rolldownOptions: { input: entry } },
    plugins: [{
      name: "entry",
      enforce: "pre",
      resolveId: (id: string) => id === entry ? id : undefined,
      load: (id: string) => id === entry ? code : undefined
    }]
  })
  return [out].flat().flatMap((built) => "output" in built ? built.output : [])
    .flatMap((file) => file.type === "chunk" ? [file.code] : []).join("\n")
}

/** What the server does with the next posts. */
export interface Behaviour {
  /** Waits before it answers. */
  wait: Promise<void>
  /** Answers with a page of its own instead, as a proxy does when the app is down. */
  isDown: boolean
}

export const listen = async () => {
  const code: Readonly<Record<string, string>> = Object.fromEntries(
    await Promise.all(Object.entries(scripts).map(async ([path, source]) => [path, await bundle(source)] as const))
  )
  const behaviour: Behaviour = { wait: Promise.resolve(), isDown: false }
  const posts: Array<string> = []
  const saved: Array<string> = []

  const draw = async (way: string, answer?: Server.Answer) => {
    const props = answer === undefined ? {} : { answer }
    const rendered = await Effect.runPromise(HtmlServer.renderToHtml(ContactPage, props))
    const script = way === "plain" ? "" : `<script type="module" src="/${way}.js"></script>`
    const head = `<!doctype html><html lang="en"><head><title>Contact</title></head>`
    const page = `${head}<body><div id="app"><!--app-html--></div>${script}</body></html>`
    return HtmlServer.document(page, rendered)
  }

  const server = createServer((request, response) => {
    const answer = async () => {
      const url = new URL(request.url ?? "/", "http://localhost")
      const script = code[url.pathname]
      if (script !== undefined) return response.writeHead(200, { "content-type": "text/javascript" }).end(script)
      const page = response.setHeader("content-type", "text/html; charset=utf-8")
      if (url.pathname === "/thanks") return page.end("<h1>Thank you</h1>")
      if (request.method !== "POST") return page.end(await draw(url.searchParams.get("way") ?? "plain"))

      const body = await text(request)
      posts.push(body)
      await behaviour.wait
      if (behaviour.isDown) return page.writeHead(502).end("<h1>Bad gateway</h1>")
      const isScript = request.headers.accept === "application/json"
      const refuse = async (answer: Server.Answer) =>
        isScript
          ? response.writeHead(422, { "content-type": "application/json" }).end(Server.toJson(answer))
          : page.writeHead(422).end(await draw("plain", answer))
      const { refuse: refuseWith, result } = Server.read(Contact, new URLSearchParams(body), Messages.english)
      if (Result.isFailure(result)) return refuse(result.failure)
      const { email, name, pin } = result.success
      if (email === "taken@example.com") {
        return refuse(refuseWith([
          { path: "email", message: "We know this address" },
          { path: "", message: "Nothing was sent" }
        ]))
      }
      saved.push(`${name} ${email} ${Redacted.value(pin).length}`)
      return isScript
        ? response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ to: "/thanks" }))
        : response.writeHead(303, { location: "/thanks" }).end()
    }
    answer().catch((error: unknown) => response.writeHead(500).end(String(error)))
  })
  server.listen(0, "127.0.0.1")
  await once(server, "listening")
  // SAFETY: a server that listens on a port has an address with that port.
  const { port } = server.address() as AddressInfo
  return { server, url: `http://127.0.0.1:${port}/contact`, behaviour, posts, saved, code }
}
