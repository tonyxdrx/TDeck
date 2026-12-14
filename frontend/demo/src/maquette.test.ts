import { accountUsage, runningSeats } from "@novadeck/core/agents/account-usage"
import { readChatOfferAnswered, writeChatOfferAnswered } from "@novadeck/core/agents/chat-offer"
import { dailyTokenTotal, tokenDay, tokenTotal } from "@novadeck/core/agents/telemetry"
import { workspaceFromSeed } from "@novadeck/core/seed"
import { createWorkspaceStore } from "@novadeck/core/store"
import { afterEach, describe, expect, it, vi } from "vitest"

import { createDemo, requestedVariant } from "./variants"

afterEach(() => {
  vi.useRealTimers()
  window.history.replaceState(null, "", "#/")
})

const open = () => {
  window.history.replaceState(null, "", "#/?demo=maquette")
  const backend = createDemo(requestedVariant())
  const workspace = workspaceFromSeed(backend.seed, { view: "grid", windowedView: "grid", now: 0 })
  const store = createWorkspaceStore(workspace, backend.commit)
  backend.commit(store.getSnapshot(), [])
  const unbind = backend.inbox!.bind!({ workspace: store })
  const stop = backend.start!({
    dispatch: (actions) => store.transact(actions as never),
    open: () => {},
  })
  return {
    backend,
    store,
    workspace,
    close: () => {
      stop()
      unbind()
    },
  }
}

describe("the maquette demo", () => {
  it("opens four agents with the mockup's team links and canvas positions", () => {
    const { workspace, close, backend } = open()
    try {
      expect(workspace.activeProjectId).toBe("projet-kpi")
      expect(workspace.projects).toHaveLength(1)
      const { state } = workspace.projects[0]!.history[0]!
      const terminals = state.roster.terminals
      expect(terminals.map(({ process, profile, name }) => [process, profile, name])).toEqual([
        ["claude", undefined, "Import SQL KPI_PAG"],
        ["claude", "deepseek", "Refonte du thème"],
        ["codex", undefined, "Tests de l'adaptateur"],
        ["agy", undefined, "README animé"],
      ])
      const [claude, deepseek] = terminals
      expect(terminals.map(({ ledBy }) => ledBy)).toEqual([
        null,
        claude!.id,
        claude!.id,
        deepseek!.id,
      ])
      expect(terminals.map(({ id }) => state.layout.canvas.geometry[id]?.position)).toEqual([
        { x: 40, y: 30 },
        { x: 420, y: 60 },
        { x: 110, y: 320 },
        { x: 500, y: 300 },
      ])
      expect(terminals.map(({ id }) => state.layout.canvas.geometry[id]?.width)).toEqual([
        300, 300, 300, 300,
      ])
      expect(backend.works!.state.getSnapshot().works[0]!.branch).toBe("main")
    } finally {
      close()
    }
  })

  it("has one answerable request, which settles in the Inbox and the terminal", async () => {
    vi.useFakeTimers()
    const { backend, close, store } = open()
    try {
      const inbox = backend.inbox!
      const pending = () =>
        inbox.state.getSnapshot().items.filter((row) => row.kind === "request" && !row.settled)
      const [row] = pending()
      expect(pending()).toHaveLength(1)
      expect(row?.kind === "request" && row.request.subject).toBe("Valider l'insertion ?")
      // A plain permission with a yes: the Home tile offers "Valider sans ouvrir" for it.
      expect(row?.kind === "request" && row.request.kind).toBe("permission")
      if (row?.kind !== "request" || row.request.dialog?.type !== "choices")
        throw new Error("Missing the import permission")
      const answer = inbox.answer(row.id, {
        kind: "request",
        answer: { type: "choice", dialog: row.request.dialog.id, option: "1" },
      })
      await vi.advanceTimersByTimeAsync(3000)
      await answer
      expect(pending()).toHaveLength(0)
      const [claude] = store.getSnapshot().projects[0]!.history[0]!.state.roster.terminals
      expect(claude?.state === "running" && claude.agent?.lastTurn?.reply).toBe(
        "Insertion validée.",
      )
    } finally {
      close()
    }
  })

  it("replays 24 hours of tokens and publishes the reference quota readings", async () => {
    vi.useFakeTimers()
    const { backend, workspace, close } = open()
    const stamps = new Set<number>()
    const stop = backend.telemetry.subscribe(() => {
      const [first] = Object.values(backend.telemetry.getSnapshot()["projet-kpi/initial"]!)
      if (first?.tokenSampleAt !== undefined) stamps.add(first.tokenSampleAt)
    })
    try {
      await vi.advanceTimersByTimeAsync(60_000)
      const telemetry = backend.telemetry.getSnapshot()
      expect(stamps.size).toBe(24)
      expect(
        Object.values(telemetry["projet-kpi/initial"]!).map(({ usage }) => tokenTotal(usage)),
      ).toEqual([182_000, 96_000, 54_000, 120_000])
      expect(dailyTokenTotal(telemetry, tokenDay(Date.now() - 60_000))).toBe(452_000)
      const accounts = accountUsage(runningSeats(workspace), telemetry)
      expect(accounts.flatMap(({ windows }) => windows.map(({ used }) => used))).toEqual([
        0.5, 0.38, 0.22, 0.61,
      ])
      expect(Object.values(telemetry["projet-kpi/initial"]!)[1]?.limits).toEqual([
        { minutes: null, used: 0.32, resetsAt: null, scope: "credit" },
      ])
      expect(accounts.at(-1)?.windows[0]?.scope).toBe("Gemini")
    } finally {
      stop()
      close()
    }
  })

  it("connects Graphify only for the maquette", () => {
    const { backend, close } = open()
    try {
      expect(backend.graphify?.state.getSnapshot().status).toBe("connected")
      expect(createDemo("agents").graphify).toBeUndefined()
    } finally {
      close()
    }
  })

  it("seeds followView: true in preferences while keeping existing preferences", () => {
    localStorage.clear()
    const { close } = open()
    try {
      const seeded = JSON.parse(localStorage.getItem("novadeck.preferences") ?? "{}")
      expect(seeded.appearance).toEqual({ theme: "bento", scheme: "system", followView: true })
    } finally {
      close()
    }

    localStorage.setItem(
      "novadeck.preferences",
      JSON.stringify({ appearance: { theme: "prisme", scheme: "dark", followView: false } }),
    )
    const again = open()
    try {
      const preserved = JSON.parse(localStorage.getItem("novadeck.preferences") ?? "{}")
      expect(preserved.appearance).toEqual({ theme: "prisme", scheme: "dark", followView: false })
      expect(preserved.dailyTokenBudget).toBe(1_000_000)
    } finally {
      again.close()
    }
  })
})

describe("the maquette demo's Agent chat offer", () => {
  it("never shows over the Notifications corner", () => {
    writeChatOfferAnswered(false)
    window.history.replaceState(null, "", "#/?demo=maquette")
    createDemo(requestedVariant())
    expect(readChatOfferAnswered()).toBe(true)
  })
})
