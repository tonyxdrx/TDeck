import type { AiProfileView } from "@novadeck/core/desktop/ai-profiles"
import type { PreferencesValue } from "@novadeck/core/types"
import { nextFrame, render, type Rendered } from "@novadeck/test-kit/render"
import { act, createElement, type ComponentProps } from "react"
import { afterEach, vi } from "vitest"

import { describe, expect, it } from "../test"
import { Preferences } from "./Preferences"
import { readPreferences } from "./preferences-storage"

// jsdom has no layout: observe no resizes.
vi.hoisted(() => {
  globalThis.ResizeObserver ??= class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
})

const mounted: Rendered[] = []
afterEach(() => mounted.splice(0).forEach((page) => page.unmount()))

type PreferenceProps = ComponentProps<typeof Preferences>

const preferences = (overrides: Partial<PreferenceProps>) =>
  createElement(Preferences, {
    open: true,
    tab: "addons",
    onTabChange: () => {},
    value: readPreferences(),
    onChange: () => {},
    onClose: () => {},
    ...overrides,
  })

const show = async (overrides: Partial<PreferenceProps>): Promise<Rendered> => {
  const page = render(preferences(overrides))
  mounted.push(page)
  // The tabs' segment group measures its indicator a frame later: let that frame pass here.
  await nextFrame()
  return page
}

const tabs = (): string[] =>
  [...document.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent ?? "")
const selected = (): string | null =>
  document.querySelector('[role="tab"][aria-selected="true"]')?.textContent ?? null

describe("the preferences of a backend with no addons", () => {
  it("opens the first available tab when a URL names Addons", async () => {
    await show({})

    expect(tabs()).not.toContain("Extensions")
    expect(selected()).toBe("Apparence")
    expect(document.querySelector('[role="tabpanel"][aria-labelledby$="addons"]')).toBeNull()
  })

  it("has no Addons tab for the chat view, which is in Appearance", async () => {
    await show({ chat: true })

    expect(tabs()).not.toContain("Extensions")
    expect(selected()).toBe("Apparence")
  })

  it("opens Agents first when it is offered", async () => {
    await show({ hibernation: { minutes: null, onChange: () => {} } })
    expect(selected()).toBe("Agents")
  })
})

describe("engine availability in Preferences", () => {
  const voiceAddon = (available: boolean): NonNullable<PreferenceProps["voice"]> => ({
    state: {
      available,
      enabled: false,
      wanted: true,
      installed: [],
      model: "turbo",
      engineInstalled: false,
      aim: "turbo",
      language: "auto",
      sizes: { engine: 1, turbo: 1, small: 1 },
      installing: null,
      check: null,
      failure: null,
      refused: null,
    },
    actions: { install: async () => {}, uninstall: () => {}, cancel: () => {}, set: () => {} },
  })
  const murmurAddon = (available: boolean): NonNullable<PreferenceProps["murmur"]> => ({
    state: {
      available,
      enabled: false,
      wanted: true,
      installed: false,
      sizes: { engine: 1, model: 1 },
      installing: null,
      check: null,
      failure: null,
      stopped: null,
      kept: false,
      unsupported: null,
      offers: 0,
      refused: null,
    },
    actions: {
      install: async () => {},
      uninstall: async () => {},
      cancel: () => {},
      set: () => {},
    },
  })

  it.each([
    [true, true],
    [true, false],
    [false, true],
    [false, false],
  ])("shows exactly the available engines (voice %s, Murmur %s)", async (voice, murmur) => {
    const options = { voice: voiceAddon(voice), murmur: murmurAddon(murmur) }
    const page = await show(options)
    expect(tabs().includes("Extensions")).toBe(voice || murmur)
    expect(selected()).toBe(voice || murmur ? "Extensions" : "Apparence")
    const panel = document.querySelector('[role="tabpanel"][aria-labelledby$="addons"]')
    expect(panel?.textContent?.includes("Dictée vocale") ?? false).toBe(voice)
    expect(panel?.textContent?.includes("Murmur") ?? false).toBe(murmur)
    page.rerender(preferences({ ...options, tab: "shortcuts" }))
    const shortcuts = document.querySelector('[role="tabpanel"][aria-labelledby$="shortcuts"]')
    expect(shortcuts?.textContent?.includes("Maintenir pour dicter")).toBe(voice)
  })

  it("keeps a direct link while waiting, then opens Addons once an engine is known", async () => {
    const onTabChange = vi.fn<PreferenceProps["onTabChange"]>()
    const waiting = { voice: voiceAddon(false), murmur: murmurAddon(false), onTabChange }
    const page = await show(waiting)
    expect(tabs()).not.toContain("Extensions")
    expect(selected()).toBe("Apparence")
    page.rerender(preferences({ ...waiting, voice: voiceAddon(true) }))
    expect(selected()).toBe("Extensions")
    expect(onTabChange).not.toHaveBeenCalled()
  })
})

describe("a tab the narrow window's list has scrolled out of sight", () => {
  it("is brought into view when the dialog opens on it, and when another is chosen", async () => {
    const brought: (string | null)[] = []
    const scrollIntoView = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function (this: Element) {
      brought.push(this.textContent)
    }
    const props = (open: boolean, tab: ComponentProps<typeof Preferences>["tab"]) => ({
      open,
      tab,
      version: "0.4.2",
      onTabChange: () => {},
      value: readPreferences(),
      onChange: () => {},
      onClose: () => {},
    })
    try {
      // The dialog mounts its content only once it opens.
      const page = render(createElement(Preferences, props(false, "about")))
      mounted.push(page)
      await nextFrame()
      expect(brought).toEqual([])

      page.rerender(createElement(Preferences, props(true, "about")))
      await nextFrame()
      expect(brought).toEqual(["À propos"])

      page.rerender(createElement(Preferences, props(true, "general")))
      await nextFrame()
      expect(brought).toEqual(["À propos", "Général"])
    } finally {
      Element.prototype.scrollIntoView = scrollIntoView
    }
  })
})

describe("the Agents tab", () => {
  const agent = (name: "claude" | "codex" | "agy") => ({
    agent: name,
    available: true,
    connected: false,
    busy: false,
  })
  const panel = (): Element | null =>
    document.querySelector('[role="tabpanel"][aria-labelledby$="agents"]')

  it("comes first, and a URL naming it opens it", async () => {
    await show({
      tab: "agents",
      agents: { list: [agent("claude")], onChange: () => {} },
    })

    expect(tabs().slice(0, 3)).toEqual(["Agents", "Apparence", "Général"])
    expect(selected()).toBe("Agents")
  })

  it("holds the agents' switches and when to stop the idle ones", async () => {
    await show({
      tab: "agents",
      agents: { list: [agent("claude"), agent("codex"), agent("agy")], onChange: () => {} },
      hibernation: { minutes: 60, onChange: () => {} },
    })

    expect(panel()?.querySelectorAll('ul[aria-label="Agents"] [role=switch]')).toHaveLength(3)
    expect(panel()?.textContent).toContain("Arrêter les agents inactifs après")
    const general = document.querySelector('[role="tabpanel"][aria-labelledby$="general"]')
    expect(general?.textContent).not.toContain("Arrêter les agents inactifs après")
    expect(general?.querySelector('ul[aria-label="Agents"]')).toBeNull()
  })

  it("is absent where the backend has neither agents nor a wait, and a URL naming it opens General", async () => {
    await show({ tab: "agents" })

    expect(tabs()).not.toContain("Agents")
    expect(selected()).toBe("Général")
  })

  it("is there for the idle wait alone", async () => {
    await show({ tab: "agents", hibernation: { minutes: null, onChange: () => {} } })

    expect(selected()).toBe("Agents")
    expect(panel()?.textContent).toContain("Arrêter les agents inactifs après")
  })
})

describe("the tab Preferences opens on when none is named", () => {
  const agent = { agent: "claude" as const, available: true, connected: false, busy: false }

  it("is Agents, the first tab, where there are agents", async () => {
    await show({ tab: null, agents: { list: [agent], onChange: () => {} } })

    expect(selected()).toBe("Agents")
  })

  it("is Agents where there is only the idle wait", async () => {
    await show({ tab: null, hibernation: { minutes: 60, onChange: () => {} } })

    expect(selected()).toBe("Agents")
  })

  it("is General where the backend has no agents", async () => {
    await show({ tab: null })

    expect(tabs()).not.toContain("Agents")
    expect(selected()).toBe("Général")
  })

  it("is General where General is named, though Agents is first", async () => {
    await show({ tab: "general", agents: { list: [agent], onChange: () => {} } })

    expect(selected()).toBe("Général")
  })
})

describe("the Agent Chat choice", () => {
  const choice = (label: "Chat" | "Terminal"): HTMLInputElement | null =>
    [...document.querySelectorAll<HTMLInputElement>('input[name="agent-presentation"]')].find(
      (input) => input.closest("label")?.textContent === label,
    ) ?? null

  it("sits under Appearance's Layout, without Experimental, and shows the saved choice", async () => {
    await show({
      tab: "appearance",
      chat: true,
      value: { ...readPreferences(), chatView: true },
    })

    expect(tabs()).not.toContain("Expérimental")
    const panel = document.querySelector('[role="tabpanel"][aria-labelledby$="appearance"]')
    expect(panel?.contains(choice("Chat"))).toBe(true)
    expect(panel?.textContent).toContain("Agent Chat")
    expect(choice("Chat")?.checked).toBe(true)
    expect(choice("Terminal")?.checked).toBe(false)
  })

  it("saves Terminal as the chat view off, and Chat as it on", async () => {
    const saved: boolean[] = []
    await show({
      tab: "appearance",
      chat: true,
      value: { ...readPreferences(), chatView: true },
      onChange: ({ chatView }) => saved.push(chatView),
    })

    choice("Terminal")!.click()
    expect(saved).toEqual([false])
    mounted.splice(0).forEach((page) => page.unmount())

    await show({
      tab: "appearance",
      chat: true,
      value: { ...readPreferences(), chatView: false },
      onChange: ({ chatView }) => saved.push(chatView),
    })
    choice("Chat")!.click()
    expect(saved).toEqual([false, true])
  })

  it("is absent where the backend reads no conversations", async () => {
    await show({ tab: "appearance" })

    expect(choice("Chat")).toBeNull()
    expect(document.body.textContent).not.toContain("Agent Chat")
    expect(document.body.textContent).toContain("Vues affichées")
  })
})

describe("the About tab", () => {
  it("is absent where the backend has no version, updates, logs or removal", async () => {
    await show({ tab: "about" })

    expect(tabs()).not.toContain("À propos")
    expect(selected()).toBe("Général")
  })

  it("holds the version, the Experimental switch and the logs, which General doesn't", async () => {
    await show({
      tab: "about",
      version: "0.4.2",
      logs: () => {},
      experimental: { on: false, onChange: () => {} },
    })

    expect(selected()).toBe("À propos")
    const panel = document.querySelector('[role="tabpanel"][aria-labelledby$="about"]')
    expect(panel?.textContent).toContain("0.4.2")
    expect(
      panel?.querySelector('[role="switch"][aria-labelledby="experimental-label"]'),
    ).not.toBeNull()
    expect(panel?.textContent).toContain("Ouvrir le dossier des journaux")
    expect(panel?.textContent).toContain("Reçois les nouvelles versions dès leur sortie")
    const general = document.querySelector('[role="tabpanel"][aria-labelledby$="general"]')
    expect(general?.textContent).not.toContain("0.4.2")
    expect(general?.textContent).not.toContain("Expérimental")
  })

  it("describes Experimental as access to features on a personal build", async () => {
    await show({
      tab: "about",
      version: "1.7.56-tony.4",
      experimental: { on: false, onChange: () => {} },
    })

    expect(document.getElementById("experimental-description")?.textContent).toContain(
      "Les mises à jour automatiques sont désactivées dans cette version personnelle.",
    )
    expect(
      document.querySelector('[role="switch"][aria-labelledby="experimental-label"]'),
    ).not.toBeNull()
  })
})

describe("the Experimental tab", () => {
  const experimental = (on: boolean | undefined) => ({ on, onChange: () => {} })

  it("is absent while the Experimental switch is off, and a URL naming it opens General", async () => {
    await show({ tab: "experimental", experimental: experimental(false) })

    expect(tabs()).not.toContain("Expérimental")
    expect(selected()).toBe("Général")
  })

  it("is absent until the app has said whether the switch is on", async () => {
    await show({ tab: "experimental", experimental: experimental(undefined) })

    expect(tabs()).not.toContain("Expérimental")
  })

  it("shows, last, while the switch is on, with agent avatars but not the chat view", async () => {
    await show({ tab: "experimental", chat: true, experimental: experimental(true) })

    expect(tabs().at(-1)).toBe("Expérimental")
    expect(selected()).toBe("Expérimental")
    const panel = document.querySelector('[role="tabpanel"][aria-labelledby$="experimental"]')
    expect(panel?.querySelector('input[name="agent-presentation"]')).toBeNull()
    expect(
      panel?.querySelector('[role="switch"][aria-labelledby="agent-avatars-label"]'),
    ).not.toBeNull()
  })

  const worktreesSwitch = (): HTMLElement | null =>
    document.querySelector('[role="switch"][aria-labelledby="agent-worktrees-label"]')

  it("holds the agent worktrees switch, which writes the backend's setting", async () => {
    const changes: boolean[] = []
    await show({
      tab: "experimental",
      experimental: experimental(true),
      worktrees: { enabled: false, onChange: (enabled) => changes.push(enabled) },
    })

    expect(worktreesSwitch()?.getAttribute("aria-checked")).toBe("false")
    expect(worktreesSwitch()?.hasAttribute("disabled")).toBe(false)
    worktreesSwitch()?.click()
    expect(changes).toEqual([true])
  })

  it("shows agent worktrees on, and disabled where the backend has none", async () => {
    await show({
      tab: "experimental",
      experimental: experimental(true),
      worktrees: { enabled: true, onChange: () => {} },
    })
    expect(worktreesSwitch()?.getAttribute("aria-checked")).toBe("true")
    mounted.splice(0).forEach((page) => page.unmount())

    await show({ tab: "experimental", experimental: experimental(true) })
    expect(worktreesSwitch()?.getAttribute("aria-checked")).toBe("false")
    expect(
      worktreesSwitch()?.hasAttribute("disabled") ||
        worktreesSwitch()?.getAttribute("aria-disabled") === "true" ||
        worktreesSwitch()?.hasAttribute("data-disabled"),
    ).toBe(true)
    expect(document.body.textContent).toContain("Indisponible ici.")
  })

  it("sits in the Experimental panel, which General's selection hides", async () => {
    await show({
      tab: "general",
      experimental: experimental(true),
      worktrees: { enabled: false, onChange: () => {} },
    })
    expect(selected()).toBe("Général")
    const panel = worktreesSwitch()?.closest('[role="tabpanel"]')
    expect(panel?.getAttribute("aria-labelledby")).toMatch(/experimental$/)
    expect(panel?.hasAttribute("hidden")).toBe(true)
  })
})

describe("the Appearance tab", () => {
  const panel = (): Element | null =>
    document.querySelector('[role="tabpanel"][aria-labelledby$="appearance"]')

  it("comes second, and a URL naming it opens it", async () => {
    await show({ tab: "appearance" })

    expect(tabs().slice(0, 2)).toEqual(["Apparence", "Général"])
    expect(selected()).toBe("Apparence")
  })

  it("holds the theme, the layout and the text, and no bell", async () => {
    await show({ tab: "appearance", notices: true })

    expect(panel()?.textContent).toContain("Thème")
    expect(panel()?.textContent).toContain("Vues affichées")
    expect(panel()?.textContent).toContain("Taille du texte des terminaux")
    expect(panel()?.textContent).toContain("Ligatures")
    expect(panel()?.textContent).not.toContain("Sonnerie")
    expect(panel()?.textContent).not.toContain("Écouter")
  })
})

describe("the General tab", () => {
  const panel = (): Element | null =>
    document.querySelector('[role="tabpanel"][aria-labelledby$="general"]')

  it("holds the notifications and the transcripts, and none of the text or agents", async () => {
    await show({
      tab: "general",
      transcripts: { enabled: true, available: true, onChange: () => {} },
      agents: { list: [], onChange: () => {} },
    })

    expect(panel()?.textContent).toContain("Prévenir quand un agent a besoin de toi")
    expect(panel()?.textContent).toContain("Prévenir quand un agent a fini")
    expect(panel()?.textContent).toContain("Transcriptions")
    expect(panel()?.textContent).not.toContain("Taille du texte des terminaux")
    expect(panel()?.textContent).not.toContain("Vues affichées")
  })

  it("holds no bell where the backend shows no desktop notifications", async () => {
    await show({ tab: "general" })

    expect(panel()?.textContent).not.toContain("Sonnerie")
    expect(panel()?.textContent).not.toContain("Écouter")
  })

  it("holds the bell, led by the theme's own sound, where it does", async () => {
    await show({ tab: "general", notices: true })

    expect(panel()?.textContent).toContain("Jouer la sonnerie")
    expect(panel()?.textContent).toContain("Sonnerie du thème (Felt)")
    expect(panel()?.textContent).toContain("Écouter")
  })

  it("names the sound of the theme in effect", async () => {
    await show({
      tab: "general",
      notices: true,
      value: {
        ...readPreferences(),
        appearance: { theme: "phosphor-green", scheme: "dark", followView: false },
      },
    })

    expect(panel()?.textContent).toContain("Sonnerie du thème (Afterglow)")
  })
})

describe("coming from a row that needs an agent connected", () => {
  it("brings that agent's switch into view and focuses it, once", async () => {
    let done = 0
    const agent = (name: "claude" | "codex") => ({
      agent: name,
      available: true,
      connected: false,
      busy: false,
    })
    await show({
      tab: "agents",
      agents: { list: [agent("claude"), agent("codex")], onChange: () => {} },
      focusAgent: "codex",
      onFocusedAgent: () => done++,
    })
    const frames = async (left: number): Promise<void> => {
      if (left === 0) return
      await nextFrame()
      await frames(left - 1)
    }
    await frames(8)

    expect(document.activeElement?.getAttribute("aria-labelledby")).toBe("agent-codex")
    expect(done).toBe(1)
  })
})

describe("an agent that is not installed, in Preferences", () => {
  const command = "curl -fsSL https://claude.ai/install.sh | bash"
  const missing = {
    agent: "claude" as const,
    available: false,
    connected: false,
    busy: false,
    installer: command,
  }
  const install = (): HTMLButtonElement | null =>
    document.querySelector<HTMLButtonElement>("button[data-agent-install]")

  it("offers Install with its command in place of its switch", async () => {
    const asked: [string, string][] = []
    await show({
      tab: "agents",
      agents: {
        list: [missing],
        onChange: () => {},
        onInstall: (agent, given) => asked.push([agent, given]),
      },
    })

    expect(install()?.getAttribute("aria-label")).toBe("Installer Claude Code")
    expect(document.getElementById("agent-claude-note")?.textContent).toContain(command)
    expect(document.querySelector('ul[aria-label="Agents"] [role=switch]')).toBeNull()
    install()?.click()
    expect(asked).toEqual([["claude", command]])
  })

  it("reads as installing, and takes no clicks, while its installer runs", async () => {
    let asked = 0
    await show({
      tab: "agents",
      agents: {
        list: [missing],
        onChange: () => {},
        onInstall: () => asked++,
        installing: new Set(["claude"]),
      },
    })

    expect(install()?.textContent).toBe("Installation…")
    // Still in the tab order, as a pending switch is.
    expect(install()?.getAttribute("aria-disabled")).toBe("true")
    expect(install()?.disabled).toBe(false)
    install()?.click()
    expect(asked).toBe(0)
  })

  it("keeps a disabled switch where nothing can install it", async () => {
    await show({ tab: "agents", agents: { list: [missing], onChange: () => {} } })

    expect(install()).toBeNull()
    expect(
      document.querySelector('ul[aria-label="Agents"] [role=switch]')?.hasAttribute("disabled"),
    ).toBe(true)
    expect(document.getElementById("agent-claude-note")?.textContent).toBe("Non installé")
  })

  it("is focused by its Install from a row that needs it connected", async () => {
    await show({
      tab: "agents",
      agents: { list: [missing], onChange: () => {}, onInstall: () => {} },
      focusAgent: "claude",
      onFocusedAgent: () => {},
    })
    await Array.from({ length: 8 }).reduce<Promise<void>>(
      (frames) => frames.then(nextFrame),
      Promise.resolve(),
    )

    expect(document.activeElement).toBe(install())
  })
})

describe("the forge integrations, in Preferences", () => {
  const forges = (on = true) => ({
    list: [{ forge: "github" as const, available: true, enabled: on, busy: false, hosts: [] }],
    onChange: () => {},
  })
  const panel = () => document.querySelector('[role="tabpanel"][aria-labelledby$="experimental"]')

  it("has a section under the Experimental switches where the backend has forges", async () => {
    await show({
      tab: "experimental",
      experimental: { on: true, onChange: () => {} },
      forges: forges(),
    })
    const section = panel()?.querySelector(
      'section[aria-labelledby="preferences-intégrations-de-forges"]',
    )
    expect(section?.querySelector("h3")?.textContent).toBe("Intégrations de forges")
    expect(section?.querySelector('ul[aria-label="Forges"] [role=switch]')).not.toBeNull()
  })

  it("has none where the backend has none", async () => {
    await show({ tab: "experimental", experimental: { on: true, onChange: () => {} } })
    expect(panel()?.textContent).not.toContain("Intégrations de forges")
  })
})

describe("the Perso tab's AI profiles", () => {
  const sampleProfile: AiProfileView = {
    id: "deepseek",
    name: "DeepSeek",
    provider: "openrouter",
    url: "https://openrouter.ai/api",
    model: "deepseek/deepseek-v4-flash",
    keyHint: "…4210",
  }

  it("lists profiles with their key hint and never shows the raw key, and tests and removes them", async () => {
    let list: readonly AiProfileView[] = [sampleProfile]
    const tested: unknown[] = []
    await show({
      tab: "personal",
      aiProfiles: {
        list: () => Promise.resolve(list),
        save: (draft) => {
          list = [
            ...list,
            {
              id: "kimi",
              name: draft.name,
              provider: draft.provider,
              url: draft.url,
              model: draft.model,
              keyHint: "…7788",
            },
          ]
          return Promise.resolve({ ok: true as const, profiles: list })
        },
        remove: (id) => {
          list = list.filter((item) => item.id !== id)
          return Promise.resolve(list)
        },
        test: (draft, key) => {
          tested.push([draft, key])
          return Promise.resolve({ ok: false as const, message: "Clé refusée." })
        },
      },
    })
    await nextFrame()

    expect(selected()).toBe("Perso")
    const panel = document.querySelector('[role="tabpanel"][aria-labelledby$="personal"]')
    expect(panel?.textContent).toContain("Profils d'IA")
    expect(panel?.textContent).toContain("DeepSeek")
    expect(panel?.textContent).toContain("…4210")

    const keyInput = document.querySelector<HTMLInputElement>("#ai-profile-key")
    expect(keyInput?.type).toBe("password")
    expect(keyInput?.value).toBe("")

    const testButton = [...document.querySelectorAll("button")].find(
      (btn) => btn.textContent === "Tester le profil",
    )
    await act(async () => {
      testButton?.click()
      await Promise.resolve()
    })
    expect(tested).toHaveLength(1)
    expect(panel?.textContent).toContain("Clé refusée.")

    const removeButton = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Supprimer DeepSeek"]',
    )
    await act(async () => {
      removeButton?.click()
      await Promise.resolve()
    })
    expect(panel?.textContent).toContain("Aucun profil enregistré.")
  })

  it("edits dailyTokenBudget and pinnedSkills in Général and omits them when empty", () => {
    const onChange = vi.fn<(next: PreferencesValue) => void>()
    render(preferences({ tab: "general", onChange }))

    const budgetInput = document.querySelector<HTMLInputElement>(
      'input[aria-labelledby="daily-token-budget-label"]',
    )
    const skillsInput = document.querySelector<HTMLInputElement>(
      'input[aria-labelledby="pinned-skills-label"]',
    )
    expect(budgetInput?.value).toBe("")
    expect(skillsInput?.value).toBe("")

    const setInputValue = (input: HTMLInputElement, next: string): void => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, next)
      input.dispatchEvent(new Event("input", { bubbles: true }))
    }

    act(() => {
      if (budgetInput) setInputValue(budgetInput, "1000000")
    })
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ dailyTokenBudget: 1_000_000 }),
    )

    act(() => {
      if (skillsInput) {
        setInputValue(skillsInput, "ponytail, review")
        skillsInput.dispatchEvent(new FocusEvent("focusout", { bubbles: true }))
      }
    })
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ pinnedSkills: ["ponytail", "review"] }),
    )
  })
})
