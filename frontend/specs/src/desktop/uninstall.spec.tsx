import { vi } from "vitest"
import { page, type Locator } from "vitest/browser"

import { openPreferencesOn, preferencesDialog } from "../support/keyboard"
import { expectStaysAbsent, openWorkspace } from "../support/workspace"
import { context, describe, expect, it } from "../test"

const tab = (name: "Agents" | "About"): Locator =>
  preferencesDialog().getByRole("tab", { name: name === "About" ? "À propos" : name })

const about = (): Locator => preferencesDialog().getByRole("tabpanel", { name: "À propos" })
const row = (): Locator => about().getByRole("button", { name: "Désinstaller…" })
const dialog = (): Locator => page.getByRole("alertdialog")
const slow = { timeout: 6000 }

describe("Preferences' Uninstall TDeck", () => {
  context("where the app offers none or nothing", () => {
    it.each([["/"], ["/?uninstall=unavailable"]])("is absent on %s", async (route) => {
      await openWorkspace(route)
      await openPreferencesOn("À propos")
      await expect.element(about().getByRole("heading", { name: "TDeck" })).toBeVisible()
      await expect.element(about().getByText("Version")).toBeVisible()
      await expectStaysAbsent(row())
      expect(about().getByText("Désinstaller TDeck").query()).toBeNull()
    })
  })

  context("for a copy a package manager installed", () => {
    it("gives the command to copy, with no way to uninstall from here", async () => {
      await openWorkspace("/?uninstall=manual")
      await openPreferencesOn("À propos")
      await expect.element(about().getByText(/Homebrew a installé TDeck/)).toBeVisible()
      await expect.element(about().getByText("brew uninstall --cask novadeck")).toBeVisible()
      vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined)
      await about().getByRole("button", { name: "Copier" }).click()
      await expect.element(about().getByRole("button", { name: "Copié" })).toBeVisible()
      expect(row().query()).toBeNull()
    })
  })

  context("for a copy the app removes", () => {
    it("asks first, keeping data by default, and cancels without a trace", async () => {
      await openWorkspace("/?uninstall=removed")
      await openPreferencesOn("À propos")
      await expect.element(about().getByText("Supprime l'application de cet ordinateur.")).toBeVisible()
      await row().click()
      await expect.element(dialog().getByText("Désinstaller l'application ?")).toBeVisible()
      await expect.element(dialog().getByText(/TDeck est supprimé de cet ordinateur/)).toBeVisible()
      await expect
        .element(dialog().getByRole("checkbox", { name: "Conserver mes projets et sessions" }))
        .toBeChecked()
      await expect.element(dialog().getByText("/home/you/Novadeck")).toBeVisible()
      await expect.element(dialog().getByRole("button", { name: "Annuler" })).toHaveFocus()
      await dialog().getByRole("button", { name: "Annuler" }).click()
      await expect.element(dialog()).not.toBeInTheDocument()
    })

    it("disconnects the connected agents, shows Removing…, then offers Quit", async () => {
      await openWorkspace("/?uninstall=removed")
      await openPreferencesOn("À propos")
      await tab("Agents").click()
      const claude = preferencesDialog().getByRole("switch", { name: "Claude Code" })
      await claude.click()
      await expect.element(claude, slow).toHaveAttribute("aria-checked", "true")
      await tab("About").click()
      await row().click()
      await expect.element(dialog().getByText(/déconnecté de Claude Code\./)).toBeVisible()
      await dialog().getByRole("button", { name: "Désinstaller", exact: true }).click()
      await expect.element(dialog().getByRole("button", { name: "Suppression…" })).toBeDisabled()
      await expect.element(dialog().getByText("TDeck est désinstallé."), slow).toBeVisible()
      await expect.element(dialog().getByRole("button", { name: "Quitter" })).toHaveFocus()
    })

    it("has no data choice where the app has no data folder", async () => {
      await openWorkspace("/?uninstall=no-data")
      await openPreferencesOn("À propos")
      await row().click()
      await expect.element(dialog().getByText("Désinstaller l'application ?")).toBeVisible()
      expect(dialog().getByRole("checkbox").query()).toBeNull()
    })

    it("keeps the dialog open with the reason when the removal fails", async () => {
      await openWorkspace("/?uninstall=failed")
      await openPreferencesOn("À propos")
      await row().click()
      await dialog().getByRole("button", { name: "Désinstaller", exact: true }).click()
      await expect
        .element(dialog().getByRole("alert"), slow)
        .toHaveTextContent("TDeck is in a folder you can't change.")
      await expect
        .element(dialog().getByRole("button", { name: "Désinstaller", exact: true }))
        .toBeEnabled()
    })

    it("keeps the advice of a failure after the terminals ended, on every retry", async () => {
      await openWorkspace("/?uninstall=stopped")
      await openPreferencesOn("À propos")
      await row().click()
      const retry = async (): Promise<void> => {
        await dialog().getByRole("button", { name: "Désinstaller", exact: true }).click()
        await expect
          .poll(() => dialog().getByRole("alert").element().textContent, slow)
          .toMatch(/quit it and open it again\.$/)
      }
      await retry()
      await retry()
    })

    it("lets a Trash refusal succeed on the second try", async () => {
      await openWorkspace("/?uninstall=trash")
      await openPreferencesOn("À propos")
      await row().click()
      await dialog().getByRole("button", { name: "Désinstaller", exact: true }).click()
      await expect
        .poll(() => dialog().getByRole("alert").element().textContent, slow)
        .toMatch(/App Management/)
      await dialog().getByRole("button", { name: "Désinstaller", exact: true }).click()
      await expect.element(dialog().getByText("TDeck est désinstallé."), slow).toBeVisible()
    })

    it("hands over to the platform's uninstaller, which finishes the job", async () => {
      await openWorkspace("/?uninstall=windows")
      await openPreferencesOn("À propos")
      await row().click()
      await expect
        .element(dialog().getByText(/Le désinstalleur Windows termine l'opération/))
        .toBeVisible()
      await dialog().getByRole("button", { name: "Continuer" }).click()
      await expect
        .element(dialog().getByText("TDeck se ferme pour lancer le désinstalleur."), slow)
        .toBeVisible()
      expect(dialog().element().querySelectorAll("button")).toHaveLength(0)
    })

    it("gives the leftover command to copy before Quit", async () => {
      await openWorkspace("/?uninstall=leftover")
      await openPreferencesOn("À propos")
      await row().click()
      await dialog().getByRole("button", { name: "Désinstaller", exact: true }).click()
      await expect
        .element(dialog().getByText("sudo rm /etc/apparmor.d/novadeck"), slow)
        .toBeVisible()
      await expect.element(dialog().getByRole("button", { name: "Copier" })).toBeVisible()
    })
  })
})
