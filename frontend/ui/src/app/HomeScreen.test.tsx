import type { AiProfileView } from "@novadeck/core/desktop/ai-profiles"
import type { InboxRow, InboxState } from "@novadeck/core/inbox"
import type { AgentConnection, Backend } from "@novadeck/core/port"
import { createStore } from "@novadeck/core/store"
import type { WorksState } from "@novadeck/core/works"
import { render } from "@novadeck/test-kit/render"
import { act, createElement } from "react"
import { vi } from "vitest"

import { describe, expect, it } from "../test"
import { openCommands } from "../test/commands"
import { WorkspaceServicesContext, type WorkspaceServices } from "./controller/context"
import { HomeScreen } from "./HomeScreen"

const setup = ({
  inboxItems = [],
  works = [],
  agents = [],
  aiProfiles = [],
  greetingName,
  openInProjectImpl,
}: {
  inboxItems?: readonly InboxRow[]
  works?: WorksState["works"]
  agents?: readonly AgentConnection[]
  aiProfiles?: readonly AiProfileView[]
  greetingName?: string
  openInProjectImpl?: () => Promise<{ item: { id: string }; window: { id: string } }>
} = {}) => {
  const openInProject = vi.fn<() => Promise<{ item: { id: string }; window: { id: string } }>>(
    openInProjectImpl ??
      (async () => ({
        item: { id: "item-1" },
        window: { id: "win-1" },
      })),
  )
  const typeInto = vi.fn<
    (
      key: { projectId: string; workspaceSessionId: string; terminalId: string },
      text: string,
    ) => boolean
  >(() => true)
  const { workspace, ui, commands, navigation } = openCommands({
    companions: { openInProject } as unknown as Backend["companions"],
  })
  if (aiProfiles.length > 0 || greetingName !== undefined) {
    ui.update((state) => ({
      ...state,
      ...(aiProfiles.length > 0 ? { aiProfiles } : {}),
      ...(greetingName !== undefined
        ? { preferences: { ...state.preferences, greetingName } }
        : {}),
    }))
  }
  const answer = vi.fn<() => void>()
  const inboxState = createStore<InboxState>({
    items: inboxItems,
    answering: {},
    failed: {},
  })
  const worksState = createStore<WorksState>({
    works,
    synced: true,
    reported: true,
  })
  const agentsState = createStore<readonly AgentConnection[]>(agents)
  const services = {
    backend: {
      inbox: { state: inboxState, answer, see: vi.fn<() => void>() },
      works: { state: worksState },
      agents: { state: agentsState },
      companions: { openInProject },
      typeInto,
    } as unknown as Backend,
    workspace,
    ui,
    navigation,
    commands,
  } as unknown as WorkspaceServices

  render(createElement(WorkspaceServicesContext, { value: services }, createElement(HomeScreen)))
  return { services, answer, openInProject, typeInto, commands }
}

const heading = (name: string): HTMLHeadingElement | undefined =>
  Array.from(document.querySelectorAll("h1, h2")).find(
    (el): el is HTMLHeadingElement => el.textContent?.trim() === name,
  )

const button = (name: string): HTMLButtonElement | undefined =>
  Array.from(document.querySelectorAll("button")).find(
    (el): el is HTMLButtonElement =>
      (el.getAttribute("aria-label") ?? el.textContent?.trim()) === name,
  )

describe("HomeScreen", () => {
  it("renders Launch and empty Recent Files when no waiting agent, suggestion, feed, or files exist", () => {
    setup()
    expect(heading("Bonjour")).toBeTruthy()
    expect(heading("Lancer")).toBeTruthy()
    expect(heading("Suggestion")).toBeUndefined()
    expect(heading("Fil de la journée")).toBeUndefined()
    expect(heading("Fichiers récents")).toBeTruthy()
    expect(document.body.textContent).toContain("Aucun fichier récent")
    expect(button("Reprendre en Focus")).toBeUndefined()
  })

  it("renders waiting agent tile and allows quick validation without opening", () => {
    const row: InboxRow = {
      id: "r-1",
      kind: "request",
      request: {
        id: "req-1",
        kind: "permission",
        tool: "Bash",
        subject: "pnpm test",
        choices: ["Yes", "No"],
        subagent: false,
        answered: false,
        askedAt: 1_700_000_000_000,
        dialog: {
          type: "choices",
          id: "req-1",
          title: "Run tests?",
          detail: "pnpm test",
          options: [{ id: "yes", label: "Yes", text: null }],
        },
      },
      source: {
        projectId: "project",
        workspaceSessionId: "initial",
        terminalId: "01",
        handle: "moth",
        agent: "claude",
        title: "Import SQL KPI_PAG",
        projectName: "project",
      },
      at: 1_700_000_000_000,
      stopped: true,
      seen: false,
    }

    const { answer } = setup({ inboxItems: [row] })
    expect(document.body.textContent).toContain("1 agent attend ta réponse")
    expect(heading("Import SQL KPI_PAG")).toBeTruthy()

    button("Valider sans ouvrir")!.click()
    expect(answer).toHaveBeenCalledWith("r-1", {
      kind: "request",
      answer: { type: "choice", dialog: "req-1", option: "yes" },
    })
  })

  it("renders recent files and suggestion from real works and opens file on click", () => {
    const today = Date.now()
    const { openInProject } = setup({
      works: [
        {
          projectId: "project",
          terminalId: "01",
          root: "/repo",
          folder: { repo: "", project: "" },
          working: false,
          branch: "feat/home",
          base: "main",
          firstSeenAt: today,
          merged: false,
          added: 12,
          removed: 3,
          unreadAdded: 12,
          unreadRemoved: 3,
          truncated: false,
          conflicts: [],
          files: [
            {
              path: "theme/mix.css",
              status: "modified",
              changedAt: today,
              added: 12,
              removed: 3,
              unreadAdded: 12,
              unreadRemoved: 3,
              conflict: false,
            },
          ],
        },
      ],
    })
    expect(heading("Suggestion")).toBeTruthy()
    expect(heading("Fil de la journée")).toBeTruthy()
    expect(heading("Fichiers récents")).toBeTruthy()

    button("theme/mix.css")!.click()
    expect(openInProject).toHaveBeenCalled()
  })

  it("uses plain approval option on a Claude plan when clicking Valider sans ouvrir", () => {
    const planRow: InboxRow = {
      id: "r-plan",
      kind: "request",
      request: {
        id: "req-plan",
        kind: "plan",
        tool: "ExitPlanMode",
        subject: "Plan",
        choices: ["Yes, and auto-accept edits", "Yes, manually approve edits"],
        subagent: false,
        answered: false,
        askedAt: Date.now(),
        dialog: {
          type: "choices",
          id: "req-plan",
          title: "Ready to code?",
          detail: null,
          options: [
            { id: "auto", label: "Yes, and auto-accept edits", text: null },
            { id: "manual", label: "Yes, manually approve edits", text: null },
          ],
        },
      },
      source: {
        projectId: "project",
        workspaceSessionId: "initial",
        terminalId: "01",
        handle: "moth",
        agent: "claude",
        title: "Plan auth",
        projectName: "project",
      },
      at: Date.now(),
      stopped: true,
      seen: false,
    }
    const { answer } = setup({ inboxItems: [planRow] })
    button("Valider sans ouvrir")!.click()
    expect(answer).toHaveBeenCalledWith("r-plan", {
      kind: "request",
      answer: { type: "choice", dialog: "req-plan", option: "manual" },
    })
  })

  it("omits unavailable agents and Équipe when Claude is not available, and renders configured AI profiles", () => {
    const { commands } = setup({
      agents: [
        { agent: "claude", available: false },
        { agent: "codex", available: true },
        { agent: "agy", available: true },
      ] as unknown as readonly AgentConnection[],
      aiProfiles: [
        {
          id: "deepseek",
          name: "DeepSeek",
          provider: "openrouter",
          url: "https://openrouter.ai/api",
          model: "deepseek/deepseek-v4-flash",
          keyHint: "…4210",
        },
      ],
    })
    expect(button("Claude")).toBeUndefined()
    expect(button("Équipe")).toBeUndefined()
    expect(button("DeepSeek")).toBeUndefined()
    expect(button("Codex")?.disabled).toBe(false)
    expect(button("Antigravity")?.disabled).toBe(false)

    // With Claude available, AI profiles render and launch via commands.add.
    document.body.innerHTML = ""
    const withClaude = setup({
      agents: [
        { agent: "claude", available: true },
        { agent: "codex", available: true },
        { agent: "agy", available: false },
      ] as unknown as readonly AgentConnection[],
      aiProfiles: [
        {
          id: "deepseek",
          name: "DeepSeek",
          provider: "deepseek",
          url: "https://api.deepseek.com/anthropic",
          model: "deepseek-flash",
          keyHint: "…4210",
        },
      ],
    })
    const addSpy = vi.spyOn(withClaude.commands, "add")
    expect(button("Antigravity")).toBeUndefined()
    expect(button("Équipe")).toBeTruthy()
    expect(button("DeepSeek")?.textContent).toBe("DeepSeek")
    expect(button("DeepSeek")?.title).toContain("estimation")
    expect(button("DeepSeek")?.title).toContain("Moyen")
    button("DeepSeek")!.click()
    expect(addSpy).toHaveBeenCalledWith({
      title: "Claude · DeepSeek",
      command: "claude",
      profile: "deepseek",
    })
    void commands
  })

  it("writes the review prompt into the terminal without sending Enter when clicking Lancer la revue", () => {
    const today = Date.now()
    const doneRow: InboxRow = {
      id: "r-done",
      kind: "update",
      update: { type: "done", subject: "Tests OK", body: "Done" },
      source: {
        projectId: "project",
        workspaceSessionId: "initial",
        terminalId: "02",
        handle: "owl",
        agent: "codex",
        title: "Tests de l'adaptateur",
        projectName: "project",
      },
      at: today,
      stopped: false,
      seen: false,
    }
    const { typeInto } = setup({ inboxItems: [doneRow] })
    button("Lancer la revue")!.click()
    expect(typeInto).toHaveBeenCalledWith(
      { projectId: "project", workspaceSessionId: "initial", terminalId: "02" },
      "/review",
    )
    expect(typeInto.mock.calls[0]?.[1]).not.toMatch(/[\r\n]/)
  })

  it("shows greetingName when set in preferences", () => {
    setup({ greetingName: "Tony" })
    expect(heading("Bonjour Tony")).toBeTruthy()
  })

  it("shows a visible error when opening a recent file fails", async () => {
    const today = Date.now()
    setup({
      works: [
        {
          projectId: "project",
          terminalId: "01",
          root: "/repo",
          folder: { repo: "", project: "" },
          working: false,
          branch: "feat/home",
          base: "main",
          firstSeenAt: today,
          merged: false,
          added: 1,
          removed: 0,
          unreadAdded: 1,
          unreadRemoved: 0,
          truncated: false,
          conflicts: [],
          files: [
            {
              path: "missing.ts",
              status: "modified",
              changedAt: today,
              added: 1,
              removed: 0,
              unreadAdded: 1,
              unreadRemoved: 0,
              conflict: false,
            },
          ],
        },
      ],
      openInProjectImpl: () => Promise.reject(new Error("missing")),
    })
    button("missing.ts")!.click()
    await vi.waitFor(() => {
      expect(document.querySelector('[role="alert"]')?.textContent).toContain("missing.ts")
    })
  })

  it("updates date and day feed after midnight", async () => {
    vi.useFakeTimers()
    try {
      const beforeMidnight = new Date(2026, 11, 9, 23, 59, 0).getTime()
      vi.setSystemTime(beforeMidnight)
      setup({
        works: [
          {
            projectId: "project",
            terminalId: "01",
            root: "/repo",
            folder: { repo: "", project: "" },
            working: false,
            branch: "feat/home",
            base: "main",
            firstSeenAt: beforeMidnight - 600_000,
            merged: false,
            added: 1,
            removed: 0,
            unreadAdded: 1,
            unreadRemoved: 0,
            truncated: false,
            conflicts: [],
            files: [
              {
                path: "theme/mix.css",
                status: "modified",
                changedAt: beforeMidnight - 600_000,
                added: 1,
                removed: 0,
                unreadAdded: 1,
                unreadRemoved: 0,
                conflict: false,
              },
            ],
          },
        ],
      })

      expect(document.querySelector(".home-bento-date")?.textContent).toContain("9 décembre")
      expect(heading("Fil de la journée")).toBeTruthy()

      await act(async () => {
        await vi.advanceTimersByTimeAsync(60_100)
      })

      expect(document.querySelector(".home-bento-date")?.textContent).toContain("10 décembre")
      expect(heading("Fil de la journée")).toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
  })
})
