import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { type Browser, type BrowserContextOptions, chromium, type Page } from "playwright"
import { listen } from "./posted-app.ts"

type App = Awaited<ReturnType<typeof listen>>

let app: App
let browser: Browser

beforeAll(async () => {
  app = await listen()
  // `CHROMIUM` is for a system where the one Playwright downloads doesn't start.
  const executablePath = process.env["CHROMIUM"]
  browser = await chromium.launch(executablePath === undefined ? {} : { executablePath })
}, 60_000)

afterAll(async () => {
  await browser.close()
  app.server.close()
})

const open = async (way: string, options?: BrowserContextOptions) => {
  const context = await browser.newContext(options)
  const page = await context.newPage()
  page.setDefaultTimeout(5000)
  await page.goto(`${app.url}?way=${way}`, { waitUntil: "networkidle" })
  return page
}

const send = (page: Page) => page.getByRole("button", { name: "Send" })
const focused = (page: Page) => page.locator(":focus").getAttribute("name")

/** The form as a screen reader finds it, after a submit with two errors. */
const refused = async (page: Page) => {
  await page.getByLabel("Name").fill("Ada")
  await page.getByLabel("Email").fill("nope")
  await send(page).click()
  await page.getByText("Enter an address with an @").waitFor()
  return page.locator("form").ariaSnapshot()
}

const fill = async (page: Page, email: string) => {
  await page.getByLabel("Name").fill("Ada")
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Message").fill("one two three\nfour")
  await page.getByLabel("PIN").fill("1234")
}

describe("a form that the server checks", () => {
  it("works without JavaScript", async () => {
    const page = await open("plain", { javaScriptEnabled: false })
    await page.getByLabel("PIN").fill("1234")
    expect(await refused(page)).toContain("Enter at least 10 characters")
    expect(await focused(page)).toBe("email")
    expect(await page.getByLabel("Email").inputValue()).toBe("nope")
    expect(await page.content()).not.toContain("1234")

    await fill(page, "ada@example.com")
    await send(page).click()
    await page.getByText("Thank you").waitFor()
    expect(app.saved.splice(0)).toEqual(["Ada ada@example.com 4"])
  }, 30_000)

  it("shows the same errors with the script as the server draws without it", async () => {
    const [plain, script, hydrated] = await Promise.all(
      ["plain", "script", "hydrated"].map(async (way) => refused(await open(way)))
    )
    expect(script).toBe(plain)
    expect(hydrated).toBe(plain)
  }, 30_000)

  it.each(["script", "hydrated"])("sends without leaving the page (%s)", async (way) => {
    const page = await open(way)
    const alert = page.getByRole("alert")
    await refused(page)
    expect(await focused(page)).toBe("email")
    const describedBy = await page.getByLabel("Email").getAttribute("aria-describedby")
    expect(describedBy?.split(" ").map((id) => id.slice(id.lastIndexOf("-")))).toEqual(["-hint", "-error"])

    // Pressed twice while the server thinks.
    const { promise, resolve } = Promise.withResolvers<void>()
    app.behaviour.wait = promise
    app.posts.length = 0
    await send(page).click()
    await send(page).click({ force: true })
    expect(await send(page).getAttribute("aria-disabled")).toBe("true")
    expect(await send(page).evaluate((button) => button === document.activeElement)).toBe(true)
    await page.getByLabel("Name").fill("Ada L")
    resolve()
    await page.locator("form[aria-busy=false]").waitFor()
    expect(app.posts).toHaveLength(1)
    expect(await page.getByLabel("Name").inputValue()).toBe("Ada L")

    app.behaviour.isDown = true
    await send(page).click()
    await alert.getByText("Not sent. Try again.").waitFor()
    expect(await alert.evaluate((element) => element === document.activeElement)).toBe(true)
    app.behaviour.isDown = false

    await fill(page, "taken@example.com")
    await send(page).click()
    await page.getByText("We know this address").waitFor()
    expect(await alert.innerText()).toBe("Nothing was sent")
    expect(await focused(page)).toBe("email")
    expect(await page.getByText("Enter at least 10 characters").count()).toBe(0)
    expect(await page.getByLabel("PIN").inputValue()).toBe("1234")

    await page.getByLabel("Email").fill("ada@example.com")
    await send(page).click()
    await page.getByText("Thank you").waitFor()
    expect(app.saved.splice(0)).toEqual(["Ada ada@example.com 4"])
  }, 30_000)

  it("keeps the errors and the text when the page around it is drawn again", async () => {
    const page = await open("hydrated")
    const before = await refused(page)
    await page.getByRole("button", { name: "Drawn 0" }).click()
    await page.getByRole("button", { name: "Drawn 1" }).waitFor()
    // The focus is on the button now, not on the field.
    expect(await page.locator("form").ariaSnapshot()).toBe(before)
  }, 30_000)

  it("keeps the schema and its texts out of the browser", () => {
    expect(Object.keys(app.code)).toEqual(["/script.js", "/hydrated.js"])
    for (const code of Object.values(app.code)) {
      expect(code).not.toContain("Enter an address with an @")
      expect(code).not.toContain("Enter a value")
    }
    expect(app.code["/script.js"]).not.toContain("effect")
  })
})
