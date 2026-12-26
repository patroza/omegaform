import { Effect, Exit, Layer, Schema, Scope } from "effect"
import { Route, type Router, UiSchema } from "effect/ui"
import { BrowserHost, BrowserRouter, Html, HtmlHydrate, HtmlServer } from "effect/ui/html"
import { AlertDialog, Dialog } from "effect/ui/kit"
import { afterEach, expect, it } from "vitest"
import { page, userEvent } from "vitest/browser"
import { OmegaForm } from "../../src/index.ts"

const Profile = Schema.Struct({ name: Schema.NonEmptyString, city: Schema.NonEmptyString })
const ProfileForm = OmegaForm.init().make("ProfileForm", Profile)

const AppRoute = Route.union({ Edit: Route.make("/"), List: Route.make("/list") })
const Message = UiSchema.TaggedEnum({ AskedToClose: {}, Closed: {}, Stayed: {} })

const EditPage = Html.component({
  name: "EditPage",
  model: Schema.Literals(["open", "closing", "closed"]),
  message: Message
}).make({
  init: () => "open",
  update: { AskedToClose: () => "closing", Closed: () => "closed", Stayed: () => "open" },
  view: (h, state) =>
    h.div(
      h.a.attr("href", "#/list").children("List"),
      h.button.on("click", Message.AskedToClose()).children("Close"),
      state === "closed"
        ? null
        : OmegaForm.Leaving(h, {
            props: { closing: state === "closing" },
            onEmit: { Closed: () => Message.Closed(), Stayed: () => Message.Stayed() },
            view: ({ asking, discard, question, stay }) =>
              h.div(
                ProfileForm.Form(h, {
                  props: { initial: { name: "Ada", city: "London" } },
                  view: ({ root }) =>
                    root(h.form).children(ProfileForm.Input(h, "name"), ProfileForm.Input(h, "city"))
                }),
                AlertDialog(h, {
                  props: { open: asking },
                  view: (dialog) =>
                    h.div(
                      dialog.portal(h.div)?.children(
                        question(dialog.popup(h.div)).children(
                          dialog.title(h.h2).children("Leave without saving?"),
                          stay(h.button).children("Stay"),
                          discard(h.button).children("Discard")
                        )
                      )
                    )
                })
              )
          })
    )
})

/** The form in a modal dialog, and the question in another on top of it. */
const DialogPage = Html.component({
  name: "DialogPage",
  model: Schema.Literals(["open", "closing", "closed"]),
  message: Message
}).make({
  init: () => "open",
  update: { AskedToClose: () => "closing", Closed: () => "closed", Stayed: () => "open" },
  view: (h, state) =>
    OmegaForm.Leaving(h, {
      props: { closing: state === "closing" },
      onEmit: { Closed: () => Message.Closed(), Stayed: () => Message.Stayed() },
      view: ({ asking, discard, question, stay }) =>
        Dialog(h, {
          props: { open: state !== "closed", modal: true },
          onEmit: {
            RequestedOpen: () => undefined,
            RequestedClose: () => Message.AskedToClose(),
            Settled: () => undefined
          },
          view: (dialog) =>
            h.div(
              dialog.portal(h.div)?.children(
                dialog.popup(h.div).children(
                  dialog.title(h.h2).children("Profile"),
                  ProfileForm.Form(h, {
                    props: { initial: { name: "Ada", city: "London" } },
                    view: ({ root }) =>
                      root(h.form).children(ProfileForm.Input(h, "name"), ProfileForm.Input(h, "city"))
                  }),
                  h.a.attr("href", "#/list").children("List"),
                  dialog.close(h.button).children("Close"),
                  AlertDialog(h, {
                    props: { open: asking },
                    view: (alert) =>
                      h.div(
                        alert.portal(h.div)?.children(
                          question(alert.popup(h.div)).children(
                            alert.title(h.h2).children("Leave without saving?"),
                            stay(h.button).children("Stay"),
                            discard(h.button).children("Discard")
                          )
                        )
                      )
                  })
                )
              )
            )
        })
    })
})

let startedOn = "the server"

const Start = Html.component({ name: "Start", model: Schema.String, message: Schema.Never }).make({
  init: () => startedOn,
  update: ($) => $.model,
  view: (h, place) => h.p(`Started on ${place}`)
})

const ServedPage = Html.component({ name: "ServedPage", model: Schema.Boolean, message: Message }).make({
  init: () => false,
  update: { AskedToClose: () => true, Closed: () => false, Stayed: () => false },
  view: (h, closing) =>
    OmegaForm.Leaving(h, {
      props: { closing },
      onEmit: { Closed: () => Message.Closed(), Stayed: () => Message.Stayed() },
      view: ({ asking, stay }) =>
        h.div(
          Start(h, {}),
          ProfileForm.Form(h, {
            props: { initial: { name: "Ada", city: "London" } },
            view: ({ root }) => root(h.form).children(ProfileForm.Input(h, "city"))
          }),
          h.button.on("click", Message.AskedToClose()).children("Close"),
          asking ? stay(h.button).children("Stay") : null
        )
    })
})

const scopes: Array<Scope.Closeable> = []

const mount = async (router?: Layer.Layer<Router.Services>, page: typeof EditPage | typeof DialogPage = EditPage) => {
  const container = document.body.appendChild(document.createElement("div"))
  const scope = Scope.makeUnsafe()
  scopes.push(scope)
  const mounted = BrowserHost.mountEffect(page, {}, container)
  await Effect.runPromise(
    (router === undefined ? mounted : Effect.flatMap(Layer.build(router), (built) => Effect.provide(mounted, built)))
      .pipe(Scope.provide(scope))
  )
}

afterEach(async () => {
  for (const scope of scopes.splice(0)) await Effect.runPromise(Scope.close(scope, Exit.void))
  document.body.replaceChildren()
  location.hash = ""
})

const city = page.getByRole("textbox", { name: "City" })
const question = page.getByRole("alertdialog")

const warnsOnUnload = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }))

it("lets the browser ask on closing the tab, without a router", async () => {
  await mount()
  expect(warnsOnUnload()).toBe(false)
  await userEvent.fill(city, "Rome")
  expect(warnsOnUnload()).toBe(true)
  await userEvent.fill(city, "London")
  expect(warnsOnUnload()).toBe(false)
  await userEvent.fill(city, "Rome")
  await userEvent.click(page.getByRole("button", { name: "Close" }))
  await userEvent.click(page.getByRole("button", { name: "Discard" }))
  await expect.element(city).not.toBeInTheDocument()
  expect(warnsOnUnload()).toBe(false)
})

it.each(["Stay", "Escape"])("gives the focus back to the field people were in: %s", async (way) => {
  await mount()
  await userEvent.fill(city, "Rome")
  await userEvent.click(page.getByRole("button", { name: "Close" }))
  // The dialog takes the focus a frame after it opens.
  await expect.element(page.getByRole("button", { name: "Stay" })).toHaveFocus()
  if (way === "Escape") await userEvent.keyboard("{Escape}")
  else await userEvent.click(page.getByRole("button", { name: "Stay" }))
  await expect.element(question).not.toBeInTheDocument()
  await expect.element(city).toHaveFocus()
  await expect.element(city).toHaveValue("Rome")
})

it.each(["Close", "Escape", "List"])("asks on top of an open modal dialog: %s", async (way) => {
  await mount(BrowserRouter.layerHash({ routes: AppRoute }), DialogPage)
  const [stay, discard] = [page.getByRole("button", { name: "Stay" }), page.getByRole("button", { name: "Discard" })]
  const leave = async () => {
    if (way === "Escape") await userEvent.keyboard("{Escape}")
    else await userEvent.click(page.getByRole(way === "List" ? "link" : "button", { name: way }))
    await expect.element(stay).toHaveFocus()
  }
  await userEvent.fill(city, "Rome")
  await leave()
  await userEvent.click(stay)
  await expect.element(question).not.toBeInTheDocument()
  await expect.element(city).toHaveFocus()
  await expect.element(city).toHaveValue("Rome")
  await leave()
  await userEvent.click(discard)
  if (way === "List") await expect.poll(() => location.hash).toBe("#/list")
  else await expect.element(city).not.toBeInTheDocument()
  await expect.element(question).not.toBeInTheDocument()
})

it("takes over a page from the server, and gives the focus back there too", async () => {
  const { html, state } = await Effect.runPromise(HtmlServer.renderToHtml(ServedPage, {}))
  const container = document.body.appendChild(document.createElement("div"))
  container.innerHTML = html
  startedOn = "the client"
  const scope = Scope.makeUnsafe()
  scopes.push(scope)
  await Effect.runPromise(HtmlHydrate.hydrateEffect(ServedPage, {}, container, state).pipe(Scope.provide(scope)))
  await userEvent.fill(city, "Rome")
  await expect.element(page.getByText("Started on the server")).toBeVisible()
  await userEvent.click(page.getByRole("button", { name: "Close" }))
  await userEvent.click(page.getByRole("button", { name: "Stay" }))
  await expect.element(city).toHaveFocus()
})

it("holds a link and the tab with the browser's router", async () => {
  await mount(BrowserRouter.layerHash({ routes: AppRoute }))
  await userEvent.fill(city, "Rome")
  expect(warnsOnUnload()).toBe(true)
  await userEvent.click(page.getByRole("link", { name: "List" }))
  await expect.element(question).toBeVisible()
  expect(location.hash).not.toBe("#/list")
  await userEvent.click(page.getByRole("button", { name: "Discard" }))
  await expect.poll(() => location.hash).toBe("#/list")
  expect(warnsOnUnload()).toBe(false)
})
