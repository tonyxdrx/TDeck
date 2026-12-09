import type { InboxRow } from "@novadeck/core/inbox"
import type { TerminalMetadata } from "@novadeck/core/types"
import type { Work } from "@novadeck/core/works"

import { describe, expect, it } from "../test"
import {
  deriveDayFeed,
  deriveRecentFiles,
  deriveSuggestion,
  formatHomeDate,
  selectWaitingAgents,
} from "./home-state"

type RunningTerminal = Extract<TerminalMetadata, { state: "running" }>
type RequestRow = Extract<InboxRow, { kind: "request" }>

const baseTerminal = (overrides: Partial<RunningTerminal> = {}): RunningTerminal => ({
  id: "t-1",
  name: "Import SQL KPI_PAG",
  directory: "~/projects/storefront",
  command: "claude",
  state: "running",
  process: "claude",
  ...overrides,
})

const waitingRow = (overrides: Partial<RequestRow> = {}): RequestRow => ({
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
      options: [
        { id: "yes", label: "Yes", text: null },
        { id: "no", label: "No", text: null },
      ],
    },
  },
  source: {
    projectId: "storefront",
    workspaceSessionId: "initial",
    terminalId: "t-1",
    handle: "moth",
    agent: "claude",
    title: "Import SQL KPI_PAG",
    projectName: "storefront",
  },
  at: 1_700_000_000_000,
  stopped: true,
  seen: false,
  ...overrides,
})

describe("home-state", () => {
  it("formats the date in French with a capitalized weekday", () => {
    const formatted = formatHomeDate(Date.UTC(2026, 11, 8, 12, 0))
    expect(formatted).toMatch(/^[A-ZÀ-Ý]/)
    expect(formatted).toContain("décembre")
  })

  it("selects waiting agents in the active project and enables quick approve for choice permissions", () => {
    const result = selectWaitingAgents([waitingRow()], "storefront")
    expect(result.count).toBe(1)
    expect(result.primary?.title).toBe("Import SQL KPI_PAG")
    expect(result.primary?.quickApprove).toEqual({
      kind: "request",
      answer: { type: "choice", dialog: "req-1", option: "yes" },
    })
  })

  it("returns no waiting agent when rows are settled or snoozed", () => {
    const result = selectWaitingAgents(
      [
        waitingRow({ snoozed: true }),
        waitingRow({ id: "r-2", settled: { how: "answered", at: 10 } }),
      ],
      "storefront",
    )
    expect(result.count).toBe(0)
    expect(result.primary).toBeNull()
  })

  it("returns null suggestion when no finished agent, done update, or changed file exists", () => {
    const suggestion = deriveSuggestion([baseTerminal()], [], [], "storefront")
    expect(suggestion).toBeNull()
  })

  it("derives a suggestion from a completed agent turn", () => {
    const finished = baseTerminal({
      agent: {
        working: false,
        lastTurn: { at: 1_700_000_100_000, outcome: "completed", reply: "Done" },
      },
    })
    const suggestion = deriveSuggestion([finished], [], [], "storefront")
    expect(suggestion?.kind).toBe("focus")
    expect(suggestion?.text).toContain("Import SQL KPI_PAG")
  })

  it("derives recent files and day feed from real works and inbox rows", () => {
    const work: Work = {
      projectId: "storefront",
      terminalId: "t-2",
      root: "/repo",
      folder: { repo: "", project: "" },
      working: false,
      branch: "feat/theme",
      base: "main",
      firstSeenAt: 1_700_000_100_000,
      merged: false,
      added: 10,
      removed: 2,
      unreadAdded: 10,
      unreadRemoved: 2,
      truncated: false,
      conflicts: [],
      files: [
        {
          path: "theme/mix.css",
          status: "modified",
          changedAt: 1_700_000_200_000,
          added: 10,
          removed: 2,
          unreadAdded: 10,
          unreadRemoved: 2,
          conflict: false,
        },
      ],
    }
    const files = deriveRecentFiles([work], [], "storefront")
    expect(files.map((f) => f.label)).toEqual(["theme/mix.css"])

    const feed = deriveDayFeed([], [waitingRow()], [work], [], "storefront")
    expect(feed).toHaveLength(2)
    expect(feed[0]?.text).toContain("theme/mix.css")
  })
})
