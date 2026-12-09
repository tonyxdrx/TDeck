import type { InboxRow, InboxState } from "@novadeck/core/inbox"
import type { Backend } from "@novadeck/core/port"
import { createStore } from "@novadeck/core/store"
import type { WorksState } from "@novadeck/core/works"
import { render } from "@novadeck/test-kit/render"
import { createElement } from "react"
import { vi } from "vitest"

import { describe, expect, it } from "../test"
import { openCommands } from "../test/commands"
import { WorkspaceServicesContext, type WorkspaceServices } from "./controller/context"
import { HomeScreen } from "./HomeScreen"

const setup = ({
  inboxItems = [],
  works = [],
}: {
  inboxItems?: readonly InboxRow[]
  works?: WorksState["works"]
} = {}) => {
  const openInProject = vi.fn<() => Promise<{ item: { id: string }; window: { id: string } }>>(
    async () => ({
      item: { id: "item-1" },
      window: { id: "win-1" },
    }),
  )
  const { workspace, ui, commands, navigation } = openCommands({
    companions: { openInProject } as unknown as Backend["companions"],
  })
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
  const services = {
    backend: {
      inbox: { state: inboxState, answer, see: vi.fn<() => void>() },
      works: { state: worksState },
      companions: { openInProject },
    } as unknown as Backend,
    workspace,
    ui,
    navigation,
    commands,
  } as unknown as WorkspaceServices

  render(createElement(WorkspaceServicesContext, { value: services }, createElement(HomeScreen)))
  return { services, answer, openInProject, commands }
}

const heading = (name: string): HTMLHeadingElement | undefined =>
  Array.from(document.querySelectorAll("h1, h2")).find(
    (el): el is HTMLHeadingElement => el.textContent?.trim() === name,
  )

const button = (name: string): HTMLButtonElement | undefined =>
  Array.from(document.querySelectorAll("button")).find(
    (el): el is HTMLButtonElement => el.textContent?.trim() === name,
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
          firstSeenAt: 1_700_000_000_000,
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
              changedAt: 1_700_000_000_000,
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
})
