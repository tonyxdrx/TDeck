import type { InboxRow } from "@novadeck/core/inbox"
import type { TerminalMetadata } from "@novadeck/core/types"
import type { Work } from "@novadeck/core/works"

import { describe, expect, it } from "../test"
import {
  deriveChangedFiles,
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

  it("picks plain approval via optionExtras on a Claude plan instead of the first auto-accept option", () => {
    const claudePlan = waitingRow({
      request: {
        id: "plan-1",
        kind: "plan",
        tool: "ExitPlanMode",
        subject: "Plan",
        choices: [
          "Yes, and auto-accept edits",
          "Yes, manually approve edits",
          "Tell Claude what to change",
        ],
        subagent: false,
        answered: false,
        askedAt: 1_700_000_000_000,
        dialog: {
          type: "choices",
          id: "plan-1",
          title: "Ready to code?",
          detail: null,
          options: [
            { id: "auto", label: "Yes, and auto-accept edits", text: null },
            { id: "manual", label: "Yes, manually approve edits", text: null },
            { id: "tell", label: "Tell Claude what to change", text: "field" },
          ],
        },
      },
    })
    const result = selectWaitingAgents([claudePlan], "storefront")
    expect(result.primary?.quickApprove).toEqual({
      kind: "request",
      answer: { type: "choice", dialog: "plan-1", option: "manual" },
    })

    const noPlainPlan = waitingRow({
      request: {
        ...claudePlan.request,
        dialog: {
          type: "choices",
          id: "plan-2",
          title: "Ready to code?",
          detail: null,
          options: [{ id: "auto", label: "Yes, and auto-accept edits", text: null }],
        },
      },
    })
    expect(selectWaitingAgents([noPlainPlan], "storefront").primary?.quickApprove).toBeNull()
  })

  it("counts distinct waiting agents rather than inbox row count", () => {
    const result = selectWaitingAgents(
      [
        waitingRow({ id: "r-1" }),
        waitingRow({ id: "r-2" }),
        waitingRow({
          id: "r-3",
          source: { ...waitingRow().source, terminalId: "t-2", title: "Second agent" },
        }),
      ],
      "storefront",
    )
    expect(result.count).toBe(2)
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
    const suggestion = deriveSuggestion([finished], [], [], "storefront", 1_700_000_100_000)
    expect(suggestion?.kind).toBe("focus")
    expect(suggestion?.text).toContain("Import SQL KPI_PAG")
    expect(suggestion && suggestion.kind === "focus" ? suggestion.cta : "").toBe("Lancer la revue")
    expect(suggestion && suggestion.kind === "focus" ? suggestion.prompt : "").toBe("/review")
  })

  it("ignores completed turns, done updates, and modified files from yesterday in suggestion", () => {
    const now = new Date(2026, 11, 9, 10, 0).getTime()
    const yesterday = new Date(2026, 11, 8, 22, 0).getTime()
    const oldTurn = baseTerminal({
      agent: {
        working: false,
        lastTurn: { at: yesterday, outcome: "completed", reply: "Done" },
      },
    })
    const oldDoneRow: InboxRow = {
      ...waitingRow({ id: "r-done", at: yesterday }),
      kind: "update",
      update: { type: "done", subject: "Done", body: "Finished" },
    }
    const oldFile = { path: "src/old.ts", label: "src/old.ts", at: yesterday }
    expect(deriveSuggestion([oldTurn], [oldDoneRow], [oldFile], "storefront", now)).toBeNull()
  })

  it("does not treat a sleeping terminal as a finished task in suggestion", () => {
    const sleeping: TerminalMetadata = {
      id: "t-sleep",
      name: "Sleeping session",
      directory: "~/projects/storefront",
      command: "claude",
      process: "claude",
      state: "sleeping",
      agent: "claude",
    }
    const suggestion = deriveSuggestion([sleeping], [], [], "storefront")
    expect(suggestion).toBeNull()
  })

  it("resolves absolute wrote paths inside project and ignores external absolute paths", () => {
    const running = baseTerminal({
      agent: {
        working: true,
        wrote: "/repo/storefront/src/index.ts",
      },
    })
    const external = baseTerminal({
      id: "t-2",
      agent: {
        working: true,
        wrote: "/tmp/scratch.txt",
      },
    })
    const now = 1_700_000_100_000
    const files = deriveRecentFiles([], [running, external], "storefront", "/repo/storefront", now)
    expect(files).toEqual([{ path: "src/index.ts", label: "src/index.ts", at: now }])
    // Written before the agent's first turn ended: today's, so it still suggests opening it.
    expect(deriveSuggestion([], [], files, "storefront", now)?.kind).toBe("file")
  })

  it("derives recent files and day feed from real works and inbox rows", () => {
    const now = 1_700_000_200_000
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
          changedAt: now,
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
    const many = {
      ...work,
      files: ["a", "b", "c", "d", "e"].map((path) => ({ ...work.files[0]!, path })),
    }
    // The Home tile shows four, as the mockup does.
    expect(deriveRecentFiles([many], [], "storefront")).toHaveLength(4)
    expect(
      deriveChangedFiles(
        [
          work,
          {
            ...work,
            files: [work.files[0]!, { ...work.files[0]!, path: "deleted.css", status: "deleted" }],
          },
          { ...work, projectId: "other", files: [{ ...work.files[0]!, path: "elsewhere.css" }] },
        ],
        "storefront",
      ),
    ).toEqual(["theme/mix.css", "deleted.css"])

    const feed = deriveDayFeed([], [waitingRow()], [work], [], "storefront", now)
    expect(feed).toHaveLength(2)
    expect(feed[0]?.text).toContain("theme/mix.css")

    const manyRows = [1, 2, 3, 4].map((i) =>
      waitingRow({
        id: `r-${i}`,
        at: now - i * 1000,
        source: { ...waitingRow().source, title: `Task ${i}` },
      }),
    )
    expect(deriveDayFeed([], manyRows, [], [], "storefront", now)).toHaveLength(3)
  })

  it("scopes day feed to current project and current day and marks failed turns as en erreur", () => {
    const now = new Date(2026, 11, 9, 15, 0).getTime()
    const yesterday = new Date(2026, 11, 8, 15, 0).getTime()
    const failedTerminal = baseTerminal({
      agent: {
        working: false,
        lastTurn: { at: now - 60_000, outcome: "failed", error: "boom" },
      },
    })
    const oldRow = waitingRow({ id: "r-old", at: yesterday })
    const feed = deriveDayFeed(
      [failedTerminal],
      [oldRow],
      [],
      [
        {
          id: "c-other",
          projectId: "other-project",
          title: "Other closed",
          summary: null,
          handle: null,
          agent: "claude",
          program: null,
          cwd: "/other",
          closedAt: now - 30_000,
          closedBy: null,
          availability: { state: "ready" },
        },
        {
          id: "c-yesterday",
          projectId: "storefront",
          title: "Yesterday closed",
          summary: null,
          handle: null,
          agent: "claude",
          program: null,
          cwd: "/repo",
          closedAt: yesterday,
          closedBy: null,
          availability: { state: "ready" },
        },
      ],
      "storefront",
      now,
    )
    expect(feed).toHaveLength(1)
    expect(feed[0]?.text).toContain("en erreur")
    expect(feed[0]?.text).not.toContain("terminé")
  })
})
