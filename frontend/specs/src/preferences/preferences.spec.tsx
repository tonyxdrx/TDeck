import { afterEach, vi } from "vitest"
import { page, type Locator } from "vitest/browser"

import { pageScheme, saveFromAnotherWindow, systemScheme } from "../support/appearance"
import {
  closePreferences,
  escapeFrom,
  openPreferences,
  openPreferencesOn,
  preferencesDialog,
} from "../support/keyboard"
import {
  expectStaysAbsent,
  openWorkspace,
  outputTextElement,
  reloadWorkspace,
  terminal,
  view,
  viewSwitcher,
} from "../support/workspace"
import { context, describe, expect, it } from "../test"

/** Opens Preferences on its Appearance tab, which holds the theme, the mode, the layout and the text. */
const openAppearance = async (): Promise<void> => {
  await openPreferencesOn("Apparence")
  await expect.element(tab("Appearance")).toHaveAttribute("aria-selected", "true")
}

/** Opens Preferences on its General tab, which holds the notifications, the bell and the transcripts. */
const openGeneral = async (): Promise<void> => {
  await openPreferencesOn("Général")
  await expect.element(tab("General")).toHaveAttribute("aria-selected", "true")
}

const tabLabels: Readonly<Record<string, string>> = {
  Agents: "Agents",
  Appearance: "Apparence",
  General: "Général",
  Addons: "Extensions",
  Personal: "Perso",
  Shortcuts: "Raccourcis",
  About: "À propos",
  Experimental: "Expérimental",
}
const tab = (
  name: "Agents" | "General" | "Appearance" | "Addons" | "Shortcuts" | "About",
): Locator => preferencesDialog().getByRole("tab", { name: tabLabels[name] ?? name })

const viewModeChoice = (name: "Focus" | "Grid" | "Canvas"): Locator =>
  preferencesDialog().getByRole("group", { name: "Vues affichées" }).getByRole("checkbox", { name: name === "Grid" ? "Grille" : name })

/** The shortcuts listed in a group, as "action: keys" in the order shown. */
const shortcutList = (group: "Partout" | "Navigation"): string[] => {
  const section = preferencesDialog().getByRole("region", { name: `Raccourcis : ${group}` })
  const keys = section.getByRole("definition").elements()
  return section
    .getByRole("term")
    .elements()
    .map((action, index) => `${action.textContent}: ${keys[index]?.textContent}`)
}

const showShortcuts = async (): Promise<void> => {
  await openPreferences()
  await tab("Shortcuts").click()
  await expect.element(tab("Shortcuts")).toHaveAttribute("aria-selected", "true")
}

/** Rendered size of a terminal's output text. */
const outputTextSize = (): number =>
  parseFloat(
    getComputedStyle(
      outputTextElement("Checkout implementation", "Nothing to commit, working tree clean."),
    ).fontSize,
  )

const modeLabels: Record<"System" | "Light" | "Dark", string> = {
  System: "Système",
  Light: "Clair",
  Dark: "Sombre",
}

const modeChoice = (name: "System" | "Light" | "Dark"): Locator =>
  preferencesDialog().getByRole("radiogroup", { name: "Mode" }).getByRole("radio", { name: modeLabels[name] })

/** Chooses a mode the way a person does: on its visible label. */
const chooseMode = async (name: "System" | "Light" | "Dark"): Promise<void> => {
  await preferencesDialog()
    .getByRole("radiogroup", { name: "Mode" })
    .getByText(modeLabels[name], { exact: true })
    .click()
  await expect.element(modeChoice(name)).toBeChecked()
}

const transcriptsSwitch = (): Locator =>
  preferencesDialog().getByRole("switch", { name: "Transcriptions" })

const ligaturesSwitch = (): Locator =>
  preferencesDialog().getByRole("switch", { name: "Ligatures" })

/** A style of a terminal's output text, as drawn. */
const outputStyle = (property: "fontVariantLigatures" | "fontFamily"): string =>
  getComputedStyle(
    outputTextElement("Checkout implementation", "Nothing to commit, working tree clean."),
  )[property]

/**
 * Waits for the checkout terminal to draw its output: an opened workspace may not have yet,
 * on a busy machine, and a read of its text's style before then finds no row.
 */
const outputDrawn = async (): Promise<void> => {
  await expect.poll(() => outputStyle("fontFamily")).toBeTruthy()
}

describe("Preferences' version", () => {
  it("shows the version the backend gives, to copy", async () => {
    await openWorkspace()
    await openPreferences()
    await tab("About").click()
    const about = preferencesDialog().getByRole("tabpanel", { name: "À propos" })
    await expect.element(about.getByText("Version")).toBeVisible()
    await expect.element(about.getByText("0.0.79")).toBeVisible()
    expect(getComputedStyle(about.getByText("0.0.79").element()).userSelect).toBe("text")
  })

  it("names a build that carries 0.0.0 a development build", async () => {
    await openWorkspace("/?version=dev")
    await openPreferences()
    await tab("About").click()
    const about = preferencesDialog().getByRole("tabpanel", { name: "À propos" })
    await expect.element(about.getByText("Version de développement")).toBeVisible()
    await expect.element(about.getByText("0.0.0")).not.toBeInTheDocument()
  })

  it("offers the logs folder, which the backend opens", async () => {
    await openWorkspace()
    await openPreferences()
    await tab("About").click()
    const about = preferencesDialog().getByRole("tabpanel", { name: "À propos" })
    await expect.element(about.getByText("Journaux", { exact: true })).toBeVisible()
    await expect
      .element(about.getByRole("button", { name: "Ouvrir le dossier des journaux" }))
      .toHaveAccessibleDescription(/À joindre à un signalement/)
  })

  it("leaves About out where the backend gives no version and keeps no logs", async () => {
    await openWorkspace("/?version=none")
    await openPreferences()
    await expect.element(tab("Appearance")).toBeVisible()
    await expect.element(tab("About")).not.toBeInTheDocument()
  })
})

describe("Preferences", () => {
  context("when choosing whether terminals keep transcripts", () => {
    it("keeps them by default, says they are saved encrypted, and turns them off", async () => {
      await openWorkspace()
      await openPreferencesOn("Général")
      await expect.element(transcriptsSwitch()).toHaveAttribute("aria-checked", "true")
      await expect
        .element(transcriptsSwitch())
        .toHaveAccessibleDescription(/Enregistrées chiffrées sur cet ordinateur/)
      await transcriptsSwitch().click()
      await expect.element(transcriptsSwitch()).toHaveAttribute("aria-checked", "false")
      await closePreferences()
      await openPreferencesOn("Général")
      await expect.element(transcriptsSwitch()).toHaveAttribute("aria-checked", "false")
    })
  })

  context("when choosing how long idle agents run", () => {
    it("stops them after an hour by default, and keeps another choice, or never", async () => {
      await openWorkspace()
      await openPreferencesOn("Agents")
      const idle = () =>
        preferencesDialog().getByRole("combobox", { name: "Arrêter les agents inactifs après" })
      await expect.element(idle()).toHaveTextContent("1 heure")
      await idle().click()
      await preferencesDialog().getByRole("option", { name: "4 heures" }).click()
      await expect.element(idle()).toHaveTextContent("4 heures")
      await closePreferences()
      await openPreferencesOn("Agents")
      await expect.element(idle()).toHaveTextContent("4 heures")
      await idle().click()
      await preferencesDialog().getByRole("option", { name: "Désactivé" }).click()
      await expect.element(idle()).toHaveTextContent("Désactivé")
    })
  })

  context("when the app cannot keep transcripts encrypted", () => {
    it("shows the switch off and disabled, and says why", async () => {
      await openWorkspace("/?transcripts=unavailable")
      await openPreferencesOn("Général")
      await expect.element(transcriptsSwitch()).toHaveAttribute("aria-checked", "false")
      await expect.element(transcriptsSwitch()).toBeDisabled()
      await expect
        .element(transcriptsSwitch())
        .toHaveAccessibleDescription(/Indisponible sur cet ordinateur.*protéger la clé/)
    })
  })

  context("when choosing whether to join ligatures", () => {
    it("draws terminals in the bundled mono without them, then joins them once turned on", async () => {
      await openWorkspace()
      await outputDrawn()
      expect(outputStyle("fontFamily")).toMatch(/^"JetBrains Mono Variable"/)
      expect(outputStyle("fontVariantLigatures")).toBe("none")
      await openPreferencesOn("Apparence")
      await expect.element(ligaturesSwitch()).toHaveAttribute("aria-checked", "false")
      await ligaturesSwitch().click()
      await expect.element(ligaturesSwitch()).toHaveAttribute("aria-checked", "true")
      await closePreferences()

      await expect.poll(() => outputStyle("fontVariantLigatures")).toBe("normal")
      await reloadWorkspace()
      await expect.poll(() => outputStyle("fontVariantLigatures")).toBe("normal")
    })
  })

  context("when opened from the header", () => {
    it("opens the first tab, Agents, with the agents' settings", async () => {
      await openWorkspace()

      await openPreferences()

      await expect.element(tab("Agents")).toHaveAttribute("aria-selected", "true")
      await expect.element(tab("General")).toHaveAttribute("aria-selected", "false")
      const agents = preferencesDialog().getByRole("tabpanel", { name: "Agents" })
      await expect.element(agents.getByRole("switch", { name: "Claude Code" })).toBeVisible()
    })

    it("opens General, which holds the notifications and the transcripts, when it is chosen", async () => {
      await openWorkspace()

      await openPreferencesOn("Général")

      await expect.element(tab("General")).toHaveAttribute("aria-selected", "true")
      await expect.element(tab("Shortcuts")).toHaveAttribute("aria-selected", "false")
      const general = preferencesDialog().getByRole("tabpanel", { name: "Général" })
      await expect
        .element(general.getByRole("switch", { name: "Prévenir quand un agent a besoin de toi" }))
        .toBeVisible()
      await expect.element(general.getByRole("switch", { name: "Transcriptions" })).toBeVisible()
    })

    it("lists Agents first, then Appearance and General", async () => {
      await openWorkspace()

      await openPreferences()

      const names = preferencesDialog()
        .getByRole("tab")
        .elements()
        .map((element) => element.textContent)
      expect(names.slice(0, 3)).toEqual(["Agents", "Apparence", "Général"])
    })
  })

  context("when linked to an old General section", () => {
    it("opens General, which still holds what it did of the notifications", async () => {
      await openWorkspace(
        "/projects/storefront/sessions/initial/focus?dialog=preferences&section=general",
      )

      await expect.element(tab("General")).toHaveAttribute("aria-selected", "true")
      await expect
        .element(
          preferencesDialog().getByRole("switch", { name: "Prévenir quand un agent a besoin de toi" }),
        )
        .toBeVisible()
    })
  })

  context("when linked to the Agents section", () => {
    it("opens it with the agents and when to stop the idle ones", async () => {
      await openWorkspace(
        "/projects/storefront/sessions/initial/focus?dialog=preferences&section=agents",
      )

      await expect.element(tab("Agents")).toHaveAttribute("aria-selected", "true")
      const agents = preferencesDialog().getByRole("tabpanel", { name: "Agents" })
      await expect.element(agents.getByRole("switch", { name: "Claude Code" })).toBeVisible()
      await expect.element(agents.getByRole("switch", { name: "Codex" })).toBeVisible()
      await expect
        .element(agents.getByRole("combobox", { name: "Arrêter les agents inactifs après" }))
        .toBeVisible()
    })
  })

  context("when choosing the Shortcuts tab", () => {
    it("replaces the General settings with the shortcut lists", async () => {
      await openWorkspace()

      await showShortcuts()

      const shortcuts = preferencesDialog().getByRole("tabpanel", { name: "Raccourcis" })
      await expect.element(shortcuts.getByRole("heading", { name: "Navigation" })).toBeVisible()
      await expect.element(shortcuts.getByRole("heading", { name: "Partout" })).toBeVisible()
      await expect
        .element(preferencesDialog().getByRole("tabpanel", { name: "Général" }))
        .not.toBeInTheDocument()
    })
  })

  for (const [label, dismiss] of [
    ["Escape", () => escapeFrom(preferencesDialog())],
    ["Close preferences", () => closePreferences()],
  ] as const) {
    context(`when dismissed with ${label}`, () => {
      it("closes and returns to the workspace", async () => {
        await openWorkspace()
        await openPreferences()

        await dismiss()

        await expect.element(preferencesDialog()).not.toBeInTheDocument()
        await expect.element(view("Focus")).toBeChecked()
      })
    })
  }
})

/** The Addons tab's panel. */
const addons = (): Locator => preferencesDialog().getByRole("tabpanel", { name: "Extensions" })

/** The Addons tab's voice input card, with its heading. */
const voiceCard = (): Locator => addons().getByRole("region", { name: "Dictée vocale" })

/** The Addons tab's Murmur card, with its heading. */
const murmurCard = (): Locator => addons().getByRole("region", { name: "Murmur" })

describe("Preferences Addons", () => {
  const showAddons = async (): Promise<void> => {
    await openPreferences()
    await tab("Addons").click()
    await expect.element(tab("Addons")).toHaveAttribute("aria-selected", "true")
  }

  context("when voice input is not installed", () => {
    it("offers it with its size, and installs with progress until it is on", async () => {
      await openWorkspace("/?voice=uninstalled")
      await showAddons()

      await expect.element(voiceCard().getByText(/n'en sort jamais/)).toBeVisible()
      await expect.element(voiceCard().getByText(/Télécharge 602 MB une fois/)).toBeVisible()
      // The person never chooses a model.
      await expect.element(voiceCard().getByText("Model", { exact: true })).not.toBeInTheDocument()
      // Off until it is installed, and the install turns it on.
      await expect
        .element(voiceCard().getByRole("switch", { name: "Activé" }))
        .toHaveAttribute("aria-checked", "false")
      await expect.element(voiceCard().getByRole("switch", { name: "Activé" })).toBeDisabled()
      await voiceCard().getByRole("button", { name: "Installer" }).click()

      await expect.element(voiceCard().getByText(/Downloading engine/)).toBeVisible()
      await expect.element(voiceCard().getByRole("progressbar")).toBeVisible()
      await expect.element(voiceCard().getByRole("button", { name: "Annuler" })).toBeVisible()
      await expect.element(voiceCard().getByText(/Downloading model/)).toBeVisible()

      const enabled = voiceCard().getByRole("switch", { name: "Activé" })
      // The demo's install takes a few seconds, its three steps together.
      await expect.element(enabled, { timeout: 10_000 }).toHaveAttribute("aria-checked", "true")
      await expect.element(voiceCard().getByText(/Vérifié : un extrait test a pris/)).toBeVisible()
      await expect.element(voiceCard().getByText("Model", { exact: true })).not.toBeInTheDocument()
      await expect.element(voiceCard().getByText(/Also install/)).not.toBeInTheDocument()
    })

    it("stops an install on Cancel", async () => {
      // Held at its first step, so Cancel stops it there, however slow the machine.
      await openWorkspace("/?voice=uninstalled&install=held")
      await showAddons()
      await voiceCard().getByRole("button", { name: "Installer" }).click()

      await voiceCard().getByRole("button", { name: "Annuler" }).click()

      await expect.element(voiceCard().getByRole("button", { name: "Installer" })).toBeVisible()
      await expect.element(voiceCard().getByRole("progressbar")).not.toBeInTheDocument()
    })
  })

  context("when voice input is installed", () => {
    it("turns off, and asks before uninstalling, saying what it frees", async () => {
      // The demo starts it installed and on.
      await openWorkspace()
      await showAddons()
      await expect
        .element(voiceCard().getByRole("switch", { name: "Activé" }))
        .toHaveAttribute("aria-checked", "true")

      await voiceCard().getByRole("switch", { name: "Activé" }).click()
      await expect
        .element(voiceCard().getByRole("switch", { name: "Activé" }))
        .toHaveAttribute("aria-checked", "false")

      await voiceCard().getByRole("button", { name: "Désinstaller" }).click()
      const confirm = page.getByRole("alertdialog", { name: "Désinstaller cet ajout ?" })
      await expect.element(confirm.getByText(/libère 602 MB/)).toBeVisible()
      await confirm.getByRole("button", { name: "Annuler" }).click()
      await expect.element(confirm).not.toBeInTheDocument()
      await expect.element(voiceCard().getByRole("switch", { name: "Activé" })).toBeVisible()

      await voiceCard().getByRole("button", { name: "Désinstaller" }).click()
      await confirm.getByRole("button", { name: "Désinstaller" }).click()
      await expect.element(voiceCard().getByRole("button", { name: "Installer" })).toBeVisible()
      // Back to the card before an install: off until the next install turns it on.
      await expect
        .element(voiceCard().getByRole("switch", { name: "Activé" }))
        .toHaveAttribute("aria-checked", "false")
    })
  })

  context("when murmur is not installed", () => {
    it("says what it does and installs with progress until it is on", async () => {
      await openWorkspace("/?murmur=uninstalled")
      await showAddons()

      await expect.element(addons().getByText(/Nomme tes terminaux/)).toBeVisible()
      await expect
        .element(murmurCard().getByText("Télécharge 1.2 GB une fois, puis fonctionne hors ligne."))
        .toBeVisible()
      await expect.element(murmurCard().getByText(/GPU/)).not.toBeInTheDocument()
      // Off until it is installed, and the install turns it on.
      await expect
        .element(murmurCard().getByRole("switch", { name: "Activé" }))
        .toHaveAttribute("aria-checked", "false")
      await expect.element(murmurCard().getByRole("switch", { name: "Activé" })).toBeDisabled()
      await murmurCard().getByRole("button", { name: "Installer" }).click()

      await expect.element(murmurCard().getByText(/Downloading engine/)).toBeVisible()
      await expect.element(murmurCard().getByRole("progressbar")).toBeVisible()
      await expect.element(murmurCard().getByRole("button", { name: "Annuler" })).toBeVisible()
      await expect.element(murmurCard().getByText(/Downloading model/)).toBeVisible()
      await expect.element(murmurCard().getByText("Checking this computer")).toBeVisible()
      await expect
        .element(murmurCard().getByText("Tourne sur Intel Arc Graphics."), { timeout: 10_000 })
        .toBeVisible()
      await expect
        .element(murmurCard().getByRole("switch", { name: "Activé" }))
        .toHaveAttribute("aria-checked", "true")
    })

    it("stops an install on Cancel", async () => {
      // Held at its first step, so Cancel stops it there, however slow the machine.
      await openWorkspace("/?murmur=uninstalled&install=held")
      await showAddons()
      await murmurCard().getByRole("button", { name: "Installer" }).click()

      await murmurCard().getByRole("button", { name: "Annuler" }).click()

      await expect.element(murmurCard().getByRole("button", { name: "Installer" })).toBeVisible()
      await expect.element(murmurCard().getByRole("progressbar")).not.toBeInTheDocument()
    })
  })

  context("when this computer can't run murmur", () => {
    it("says Not available in place of Install, with the reason behind Details", async () => {
      await openWorkspace("/?murmur=unsupported")
      await showAddons()

      await expect.element(murmurCard().getByText("Indisponible sur cet ordinateur")).toBeVisible()
      await expect
        .element(murmurCard().getByRole("button", { name: "Installer" }))
        .not.toBeInTheDocument()
      await expect.element(murmurCard().getByText(/Vulkan driver/)).not.toBeVisible()
      await murmurCard().getByText("Détails").click()
      await expect.element(murmurCard().getByText(/Vulkan driver/)).toBeVisible()
    })

    it("checks again from Details, which installs afresh", async () => {
      await openWorkspace("/?murmur=unsupported")
      await showAddons()
      await murmurCard().getByText("Détails").click()
      await murmurCard().getByRole("button", { name: "Revérifier" }).click()

      await expect.element(murmurCard().getByText(/Downloading/)).toBeVisible()
      await expect
        .element(murmurCard().getByText("Tourne sur Intel Arc Graphics."), { timeout: 10_000 })
        .toBeVisible()
    })

    it("lands there when the install's check finds no device, with no error to try again", async () => {
      await openWorkspace("/?murmur=no-device")
      await showAddons()
      await murmurCard().getByRole("button", { name: "Installer" }).click()

      await expect
        .element(murmurCard().getByText("Indisponible sur cet ordinateur"), { timeout: 10_000 })
        .toBeVisible()
      await expect
        .element(murmurCard().getByRole("button", { name: "Réessayer" }))
        .not.toBeInTheDocument()
      await expect.element(murmurCard().getByRole("alert")).not.toBeInTheDocument()
    })
  })

  context("when murmur is installed", () => {
    it("turns off, and asks before uninstalling, saying what it frees", async () => {
      await openWorkspace("/?murmur=uninstalled")
      await showAddons()
      await murmurCard().getByRole("button", { name: "Installer" }).click()
      const enabled = murmurCard().getByRole("switch", { name: "Activé" })
      await expect.element(murmurCard().getByText(/Tourne sur/), { timeout: 10_000 }).toBeVisible()

      await enabled.click()
      await expect.element(enabled).toHaveAttribute("aria-checked", "false")

      await murmurCard().getByRole("button", { name: "Désinstaller" }).click()
      const confirm = page.getByRole("alertdialog", { name: "Désinstaller cet ajout ?" })
      await expect.element(confirm.getByText(/libère 1\.2 GB/)).toBeVisible()
      await confirm.getByRole("button", { name: "Annuler" }).click()
      await expect.element(confirm).not.toBeInTheDocument()

      await murmurCard().getByRole("button", { name: "Désinstaller" }).click()
      await confirm.getByRole("button", { name: "Désinstaller" }).click()
      await expect.element(murmurCard().getByRole("button", { name: "Installer" })).toBeVisible()
      await expect
        .element(murmurCard().getByRole("switch", { name: "Activé" }))
        .toHaveAttribute("aria-checked", "false")
    })
  })

  context("when linked to directly", () => {
    it("opens on the Addons tab", async () => {
      await openWorkspace(
        "/projects/storefront/sessions/initial/focus?dialog=preferences&section=addons",
      )
      await expect.element(tab("Addons")).toHaveAttribute("aria-selected", "true")
    })
  })
})

describe("Shortcut list", () => {
  context("on Windows and Linux", () => {
    it("groups modifier shortcuts under Anywhere with Ctrl labels", async () => {
      vi.spyOn(navigator, "platform", "get").mockReturnValue("Win32")
      await openWorkspace()

      await showShortcuts()

      expect(shortcutList("Partout")).toEqual([
        "Rechercher un terminal: CtrlShiftK",
        "Terminaux récents: CtrlTab",
        "Terminal récent précédent: CtrlShiftTab",
        "Basculer en vue Focus: CtrlShiftEnter",
        "Ouvrir Accueil: CtrlShiftF7",
        "Ouvrir Quotas: CtrlShiftF8",
        "Basculer en mode Zen: CtrlShiftZ",
        "Nouveau terminal: CtrlShiftT",
        "Nouvelle session: CtrlShiftN",
        "Afficher / masquer Terminaux: CtrlShiftE",
        "Afficher / masquer Sessions: CtrlShiftS",
        "Afficher / masquer Notifications: CtrlShiftB",
        "Afficher / masquer Worktrees: CtrlShiftG",
        "Afficher / masquer Fichiers: CtrlShiftF",
        "Afficher / masquer Historique: CtrlShiftH",
        "Ouvrir les préférences: Ctrl,",
        "Naviguer dans l'espace de travail: ShiftEsc",
        "Maintenir pour dicter: CtrlShiftM",
        "Terminal dans cette direction: CtrlShift↑↓←→",
        "Aller au projet épinglé: CtrlShift1–9",
      ])
    })

    it("lists the keys that work after Shift+Esc under Navigating", async () => {
      await openWorkspace()

      await showShortcuts()

      expect(shortcutList("Navigation")).toEqual([
        "Terminal dans cette direction: ↑↓←→",
        "Vue précédente / suivante: Shift←→",
        "Revenir dans le terminal: EnterEsc",
        "Renommer le terminal actif: F2",
        "Fermer le terminal actif: Delete",
        "Zoomer / dézoomer le Canvas: +−",
        "Ajuster le Canvas à tous les terminaux: 0",
      ])
      await expect
        .element(
          preferencesDialog().getByText(
            "Après Maj+Échap, jusqu'à ce que tu tapes, appuies sur Entrée ou Échap, ou cliques.",
          ),
        )
        .toBeVisible()
    })
  })

  context("on macOS", () => {
    it("labels Command shortcuts with ⌘ and keeps Ctrl for recent terminals", async () => {
      // Chromium reports the real platform; stand in for a Mac so the app picks its bindings.
      vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel")
      await openWorkspace()

      await showShortcuts()

      expect(shortcutList("Partout")).toEqual([
        "Rechercher un terminal: ⌘K",
        "Terminaux récents: CtrlTab",
        "Terminal récent précédent: CtrlShiftTab",
        "Basculer en vue Focus: ⌘Enter",
        "Ouvrir Accueil: ⌘ShiftF7",
        "Ouvrir Quotas: ⌘ShiftF8",
        "Basculer en mode Zen: ⌘ShiftZ",
        "Nouveau terminal: ⌘T",
        "Nouvelle session: ⌘ShiftN",
        "Afficher / masquer Terminaux: ⌘ShiftE",
        "Afficher / masquer Sessions: ⌘ShiftS",
        "Afficher / masquer Notifications: ⌘ShiftB",
        "Afficher / masquer Worktrees: ⌘ShiftG",
        "Afficher / masquer Fichiers: ⌘ShiftF",
        "Afficher / masquer Historique: ⌘ShiftH",
        "Ouvrir les préférences: ⌘,",
        "Naviguer dans l'espace de travail: ShiftEsc",
        "Maintenir pour dicter: CtrlShiftM",
        "Terminal dans cette direction: ⌘⌥↑↓←→",
        "Aller au projet épinglé: ⌘1–9",
      ])
    })
  })
})

describe("View mode preferences", () => {
  context("when a view is turned off", () => {
    it("removes it from the view switcher and keeps that after reopening", async () => {
      await openWorkspace()
      await openAppearance()

      await viewModeChoice("Grid").click()
      await closePreferences()

      await expect.element(view("Grid")).not.toBeInTheDocument()
      await expect.element(view("Canvas")).toBeInTheDocument()

      await reloadWorkspace()
      await expect.element(viewSwitcher().getByRole("radio")).toHaveLength(4)
      await expect.element(view("Grid")).not.toBeInTheDocument()
    })
  })

  context("when the current view is turned off", () => {
    it("moves to the next enabled view", async () => {
      await openWorkspace()
      await openAppearance()

      await viewModeChoice("Focus").click()
      await closePreferences()

      await expect.element(view("Focus")).not.toBeInTheDocument()
      await expect.element(view("Grid")).toBeChecked()
      await expect.element(terminal("Checkout implementation")).toBeVisible()
    })
  })

  context("when only one view is left", () => {
    it("keeps that view from being turned off", async () => {
      await openWorkspace()
      await openAppearance()

      await viewModeChoice("Grid").click()
      await viewModeChoice("Canvas").click()

      await expect.element(viewModeChoice("Focus")).toBeChecked()
      await expect.element(viewModeChoice("Focus")).toBeDisabled()
      await expect.element(viewModeChoice("Grid")).toBeEnabled()
    })
  })
})

describe("Terminal text size preference", () => {
  context("when a larger size is chosen", () => {
    it("enlarges terminal text and keeps it after reopening", async () => {
      await openWorkspace()
      await outputDrawn()
      const initial = outputTextSize()
      await openAppearance()

      await preferencesDialog().getByRole("combobox", { name: "Taille du texte des terminaux" }).click()
      await preferencesDialog().getByRole("option", { name: "15px" }).click()
      await expect
        .element(preferencesDialog().getByRole("combobox", { name: "Taille du texte des terminaux" }))
        .toHaveTextContent("15px")
      await closePreferences()

      await expect.poll(outputTextSize).toBeGreaterThan(initial)

      await reloadWorkspace()
      await expect.poll(outputTextSize).toBeGreaterThan(initial)
      await openAppearance()
      await expect
        .element(preferencesDialog().getByRole("combobox", { name: "Taille du texte des terminaux" }))
        .toHaveTextContent("15px")
    })
  })
})

describe("Appearance preference", () => {
  afterEach(() => systemScheme(null))

  context("when Dark is chosen", () => {
    it("draws the app dark and keeps it after reopening", async () => {
      await systemScheme("light")
      await openWorkspace()
      await openAppearance()
      await chooseMode("Light")
      await expect.poll(pageScheme).toBe("light")

      await chooseMode("Dark")

      await expect.poll(pageScheme).toBe("dark")
      await closePreferences()
      // As a fresh load finds it: nothing on <html> until the app shows what it saved.
      document.documentElement.removeAttribute("data-scheme")
      await reloadWorkspace()
      expect(document.documentElement.dataset).toMatchObject({ theme: "coolant", scheme: "dark" })
      await expect.poll(pageScheme).toBe("dark")
      await openAppearance()
      await expect.element(modeChoice("Dark")).toBeChecked()
    })
  })

  context("when Light is chosen", () => {
    it("stays light while the system is dark", async () => {
      await systemScheme("dark")
      await openWorkspace()
      await expect.poll(pageScheme).toBe("dark")
      await openAppearance()

      await chooseMode("Light")

      await expect.poll(pageScheme).toBe("light")
    })
  })

  context("when a theme with only a dark scheme is chosen", () => {
    it("disables Mode and keeps the page dark while the system is light", async () => {
      await systemScheme("light")
      await openWorkspace()
      await openAppearance()
      await chooseMode("Light")
      await expect.poll(pageScheme).toBe("light")

      await preferencesDialog().getByRole("combobox", { name: "Thème" }).click()
      await preferencesDialog().getByRole("option", { name: "Phosphor Green" }).click()

      await expect
        .element(preferencesDialog().getByRole("combobox", { name: "Thème" }))
        .toHaveTextContent("Phosphor Green")
      await expect.element(modeChoice("Light")).toBeDisabled()
      await expect.element(modeChoice("Dark")).toBeChecked()
      await expect
        .element(preferencesDialog().getByRole("group", { name: "Mode" }))
        .toHaveAccessibleDescription("Phosphor Green n'existe qu'en mode sombre.")
      await expect.poll(pageScheme).toBe("dark")
      expect(document.documentElement.dataset.theme).toBe("phosphor-green")
    })

    it("keeps the theme after reloading and gives Coolant its mode back", async () => {
      await systemScheme("light")
      await openWorkspace()
      await openAppearance()
      await chooseMode("Light")
      await preferencesDialog().getByRole("combobox", { name: "Thème" }).click()
      await preferencesDialog().getByRole("option", { name: "Phosphor Green" }).click()
      await expect.poll(pageScheme).toBe("dark")
      await closePreferences()

      // As a fresh load finds it: nothing on <html> until the app shows what it saved.
      document.documentElement.removeAttribute("data-theme")
      document.documentElement.removeAttribute("data-scheme")
      await reloadWorkspace()
      expect(document.documentElement.dataset).toMatchObject({
        theme: "phosphor-green",
        scheme: "dark",
      })
      await openAppearance()

      await preferencesDialog().getByRole("combobox", { name: "Thème" }).click()
      await preferencesDialog().getByRole("option", { name: "Coolant" }).click()

      await expect.poll(pageScheme).toBe("light")
      await expect.element(modeChoice("Light")).toBeChecked()
    })
  })

  context("when the saved theme is one the app does not know", () => {
    it("draws and lists Coolant, and keeps the saved id", async () => {
      await systemScheme("light")
      await openWorkspace()
      await openAppearance()

      const saved = JSON.parse(localStorage.getItem("novadeck.preferences") ?? "{}")
      saveFromAnotherWindow("novadeck.preferences", {
        ...saved,
        appearance: { theme: "ember", scheme: "light" },
      })

      await expect
        .element(preferencesDialog().getByRole("combobox", { name: "Thème" }))
        .toHaveTextContent("Coolant")
      expect(JSON.parse(localStorage.getItem("novadeck.preferences")!).appearance.theme).toBe(
        "ember",
      )
    })

    it("saves Coolant when the person picks it", async () => {
      await systemScheme("light")
      await openWorkspace()
      await openAppearance()
      const saved = JSON.parse(localStorage.getItem("novadeck.preferences") ?? "{}")
      saveFromAnotherWindow("novadeck.preferences", {
        ...saved,
        appearance: { theme: "ember", scheme: "light" },
      })
      await expect
        .element(preferencesDialog().getByRole("combobox", { name: "Thème" }))
        .toHaveTextContent("Coolant")

      await preferencesDialog().getByRole("combobox", { name: "Thème" }).click()
      await preferencesDialog().getByRole("option", { name: "Coolant" }).click()

      await expect
        .poll(() => JSON.parse(localStorage.getItem("novadeck.preferences")!).appearance.theme)
        .toBe("coolant")
    })
  })

  context("when following the system", () => {
    it("changes with the system's scheme while the app is open", async () => {
      await systemScheme("light")
      await openWorkspace()
      await openAppearance()
      await chooseMode("Light")
      await chooseMode("System")
      await closePreferences()
      await expect.poll(pageScheme).toBe("light")

      await systemScheme("dark")
      await expect.poll(pageScheme).toBe("dark")

      await systemScheme("light")
      await expect.poll(pageScheme).toBe("light")
    })
  })

  context("when another window chooses a mode", () => {
    it("draws this window in it too and shows the choice", async () => {
      await systemScheme("light")
      await openWorkspace()
      await openAppearance()
      await expect.element(modeChoice("System")).toBeChecked()

      const saved = JSON.parse(localStorage.getItem("novadeck.preferences") ?? "{}")
      saveFromAnotherWindow("novadeck.preferences", {
        ...saved,
        appearance: { theme: "coolant", scheme: "dark" },
      })

      await expect.poll(pageScheme).toBe("dark")
      await expect.element(modeChoice("Dark")).toBeChecked()
    })
  })

  context("on the Appearance tab", () => {
    it("holds the theme, the mode, the layout and the text, which General no longer does", async () => {
      await openWorkspace()
      await openAppearance()

      const appearance = preferencesDialog().getByRole("tabpanel", { name: "Apparence" })
      await expect
        .element(appearance.getByRole("combobox", { name: "Thème" }))
        .toHaveTextContent("Coolant")
      await expect.element(modeChoice("System")).toBeChecked()
      await expect.element(viewModeChoice("Focus")).toBeChecked()
      await expect.element(viewModeChoice("Grid")).toBeChecked()
      await expect.element(viewModeChoice("Canvas")).toBeChecked()
      await expect
        .element(appearance.getByRole("combobox", { name: "Taille du texte des terminaux" }))
        .toHaveTextContent("13px")
      await expect.element(appearance.getByRole("switch", { name: "Ligatures" })).toBeVisible()
      await tab("General").click()
      await expect
        .element(preferencesDialog().getByRole("combobox", { name: "Thème" }))
        .not.toBeInTheDocument()
      await expect
        .element(preferencesDialog().getByRole("combobox", { name: "Taille du texte des terminaux" }))
        .not.toBeInTheDocument()
    })
  })

  describe("the bell", () => {
    const sound = () => preferencesDialog().getByRole("combobox", { name: "Son" })
    const savedChoice = () =>
      JSON.parse(localStorage.getItem("novadeck.preferences") ?? "{}").soundChoice

    it("follows the theme until another sound is chosen, which it keeps", async () => {
      await openWorkspace("/?desktop=on")
      await openAppearance()
      await preferencesDialog().getByRole("combobox", { name: "Thème" }).click()
      await preferencesDialog().getByRole("option", { name: "Phosphor Amber" }).click()
      await tab("General").click()
      await expect.element(sound()).toHaveTextContent("Sonnerie du thème (Afterglow)")

      await sound().click()
      // The theme's own first, then every sound, by name.
      await expect
        .poll(() =>
          preferencesDialog()
            .getByRole("listbox", { name: "Son" })
            .getByRole("option")
            .elements()
            .map((option) => option.textContent),
        )
        .toEqual(["Sonnerie du thème (Afterglow)", "Felt", "Afterglow", "Settle", "Beam"])
      await preferencesDialog().getByRole("option", { name: "Beam" }).click()
      await expect.element(sound()).toHaveTextContent("Beam")
      await expect.poll(savedChoice).toBe("beam")
      await closePreferences()
      await openGeneral()
      await expect.element(sound()).toHaveTextContent("Beam")
    })

    it("plays a sound as it is picked", async () => {
      const played: string[] = []
      const play = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
        played.push(this.src)
        return Promise.resolve()
      }
      try {
        await openWorkspace("/?desktop=on")
        await openGeneral()

        await sound().click()
        await preferencesDialog().getByRole("option", { name: "Settle" }).click()
        await expect.poll(() => played).toHaveLength(1)
        expect(played[0]).toContain("settle")
      } finally {
        HTMLMediaElement.prototype.play = play
      }
    })

    const soundSwitch = () => preferencesDialog().getByRole("switch", { name: "Jouer la sonnerie" })

    it("is set where the app shows desktop notifications, its sound and volume only while it rings", async () => {
      await openWorkspace("/?desktop=on")
      await openGeneral()
      const volume = () => preferencesDialog().getByRole("slider", { name: "Volume" })
      const hear = () => preferencesDialog().getByRole("button", { name: "Écouter" })

      await expect.element(soundSwitch()).toBeChecked()
      await expect.element(sound()).toBeVisible()
      await expect.element(hear()).toBeVisible()
      await expect.element(volume()).toBeVisible()
      await soundSwitch().click()
      await expect.element(soundSwitch()).not.toBeChecked()
      await expect.element(sound()).not.toBeInTheDocument()
      await expect.element(hear()).not.toBeInTheDocument()
      await expect.element(volume()).not.toBeInTheDocument()
      await soundSwitch().click()
      await expect.element(volume()).toBeVisible()
    })

    it("keeps the volume it is set to, said as a percentage", async () => {
      await openWorkspace("/?desktop=on")
      await openGeneral()
      const volume = () => preferencesDialog().getByRole("slider", { name: "Volume" })

      await expect.element(volume()).toHaveAttribute("aria-valuetext", "60%")
      await volume().fill("0.3")
      await expect.element(volume()).toHaveAttribute("aria-valuetext", "30%")
      await closePreferences()
      await openGeneral()
      await expect.element(volume()).toHaveValue("0.3")
    })

    it("is left out where the app shows no desktop notifications", async () => {
      await openWorkspace()
      await openPreferencesOn("Général")

      await expect
        .element(
          preferencesDialog().getByRole("switch", { name: "Prévenir quand un agent a besoin de toi" }),
        )
        .toBeVisible()
      await expect.element(soundSwitch()).not.toBeInTheDocument()
      await expectStaysAbsent(soundSwitch())
      await expect
        .element(preferencesDialog().getByRole("combobox", { name: "Son" }))
        .not.toBeInTheDocument()
    })
  })
})
