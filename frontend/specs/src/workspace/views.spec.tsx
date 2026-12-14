import { page } from "vitest/browser"

import { closePreferences, openPreferencesOn } from "../support/keyboard"
import { focusView, gridView } from "../support/layouts"
import {
  chooseView,
  clickInto,
  commandInput,
  expectSelected,
  expectStaysAbsent,
  focusStage,
  labelled,
  navigateChip,
  openWorkspace,
  press,
  sidebar,
  terminal,
  terminalTab,
  view,
  viewSwitcher,
} from "../support/workspace"
import { context, describe, expect, it } from "../test"

const disableView = async (name: "Focus" | "Grid" | "Canvas"): Promise<void> => {
  await openPreferencesOn("Apparence")
  await page
    .getByRole("group", { name: "Vues affichées" })
    .getByRole("checkbox", { name: name === "Grid" ? "Grille" : name })
    .click()
  await closePreferences()
}

describe("workspace views", () => {
  context("when the workspace opens", () => {
    it("shows the first terminal in Focus", async () => {
      await openWorkspace()

      await expect.element(view("Focus")).toBeChecked()
      await expect.element(terminal("Checkout implementation")).toBeVisible()
      await expect.element(terminal("Dev server")).not.toBeInTheDocument()
      await expectSelected("Checkout implementation")
    })
  })

  for (const name of ["Grid", "Canvas"] as const) {
    context(`when switching to ${name}`, () => {
      it("shows every terminal and keeps the selection", async () => {
        await openWorkspace()
        await terminalTab("Dev server").click()

        await chooseView(name)

        await expect
          .poll(() => page.getByRole("region", { name: /^Terminal / }).elements())
          .toHaveLength(6)
        await expectSelected("Dev server")
      })
    })
  }

  for (const name of ["Focus", "Grid", "Canvas"] as const) {
    context(`when pressing Escape in ${name}`, () => {
      it("does nothing outside navigate mode: it keeps the selection and the sidebar", async () => {
        await openWorkspace()
        await chooseView(name)
        await terminalTab("Dev server").click()
        await focusStage()

        await press("{Escape}")

        await expectSelected("Dev server")
        await expect.element(sidebar()).toBeVisible()
        await expectStaysAbsent(navigateChip())
      })

      it("leaves Escape to a focused terminal input", async () => {
        await openWorkspace()
        await chooseView(name)
        await terminalTab("Dev server").click()
        await clickInto("Dev server")

        await press("{Escape}")

        await expectSelected("Dev server")
        await expect.element(commandInput("Dev server")).toHaveFocus()
      })
    })
  }
})

describe("available view modes", () => {
  context("when a view is disabled in Preferences", () => {
    it("removes it from the view switcher", async () => {
      await openWorkspace()
      await expect.element(view("Grid")).toBeInTheDocument()

      await disableView("Grid")

      await expect.element(view("Grid")).not.toBeInTheDocument()
      await expect.element(viewSwitcher().getByRole("radio")).toHaveLength(4)
    })

    it("offers the remaining windowed view from the Focus header", async () => {
      await openWorkspace()
      await expect.element(page.getByRole("button", { name: "Ouvrir en Grille" })).toBeVisible()

      await disableView("Grid")

      await expect.element(page.getByRole("button", { name: "Ouvrir en Canvas" })).toBeVisible()
      await expect
        .element(page.getByRole("button", { name: "Ouvrir en Grille" }))
        .not.toBeInTheDocument()
    })

    it("moves away from the view when it is the current one", async () => {
      await openWorkspace()
      await chooseView("Grid")

      await disableView("Grid")

      await expect.element(gridView()).not.toBeInTheDocument()
      await expect
        .poll(() => viewSwitcher().getByRole("radio", { checked: true }).elements())
        .toHaveLength(1)
    })
  })

  context("when Focus is disabled", () => {
    it("leaves no Focus action on Grid terminals", async () => {
      await openWorkspace()
      await chooseView("Grid")
      await expect
        .element(page.getByRole("button", { name: labelled("Focus sur ", "Tests") }))
        .toBeInTheDocument()

      await disableView("Focus")

      await expect.element(view("Focus")).not.toBeInTheDocument()
      await expect
        .element(page.getByRole("button", { name: labelled("Focus sur ", "Tests") }))
        .not.toBeInTheDocument()
    })
  })

  context("when only one view remains", () => {
    it("keeps showing that view with no view to switch to", async () => {
      await openWorkspace()

      await disableView("Grid")
      await disableView("Canvas")

      await expect.element(focusView()).toBeVisible()
      await expect.element(page.getByRole("button", { name: /^Open in / })).not.toBeInTheDocument()
    })

    it("keeps Accueil, Quotas and Zen available", async () => {
      await openWorkspace()

      await disableView("Grid")
      await disableView("Canvas")

      await expect.element(viewSwitcher().getByRole("radio")).toHaveLength(3)
      await expect.element(viewSwitcher().getByRole("radio", { name: "Accueil" })).toBeVisible()
      await expect.element(viewSwitcher().getByRole("radio", { name: "Quotas" })).toBeVisible()
      await expect.element(page.getByRole("button", { name: "Passer en mode Zen" })).toBeVisible()

      await page.getByRole("button", { name: "Passer en mode Zen" }).click()
      const dock = page.getByRole("group", { name: "Zen controls" })
      await expect.element(dock.getByRole("button", { name: "Exit Zen" })).toBeVisible()
      await expect.element(dock.getByRole("button", { name: /view$/ })).not.toBeInTheDocument()
    })

    it("adds a view back once it is enabled", async () => {
      await openWorkspace()
      await disableView("Grid")
      await disableView("Canvas")
      await expect.element(view("Grid")).not.toBeInTheDocument()

      // The same checkbox turns Grid back on.
      await disableView("Grid")

      await expect.element(view("Grid")).toBeInTheDocument()
    })
  })
})
