import { bureauDesks } from "./bureau"
import type { InboxRow } from "./inbox"
import { describe, expect, it } from "./test"
import { terminalFixture } from "./testing"
import type { TerminalMetadata, TerminalRoster } from "./types"

const target = { projectId: "project", workspaceSessionId: "session" }
const terminal = (n: number, extra: Partial<TerminalMetadata> = {}): TerminalMetadata =>
  ({
    ...terminalFixture(n, "/project"),
    handle: `agent${n}`,
    process: "claude",
    agentRan: true,
    state: "running",
    ...extra,
  }) as TerminalMetadata
const roster = (...terminals: TerminalMetadata[]): TerminalRoster => ({
  terminals,
  windows: [],
  order: [],
})
const row = (terminalId: string, content: object, at = 1): InboxRow =>
  ({
    id: `${at}`,
    source: { ...target, terminalId, handle: "agent", agent: "claude", title: "", projectName: "" },
    at,
    stopped: true,
    seen: false,
    ...content,
  }) as InboxRow
const update = (terminalId: string, type: "done" | "told", subject = "Sujet", at = 1) =>
  row(terminalId, { kind: "update", update: { type, subject, body: "" } }, at)
const ask = (terminalId: string) =>
  row(terminalId, { kind: "ask", ask: { shape: { type: "text" } } })
const trouble = (terminalId: string) =>
  row(terminalId, { kind: "trouble", trouble: { type: "failed", error: null } })
const desks = (terminals: TerminalMetadata[], rows: InboxRow[] = []) =>
  bureauDesks(roster(...terminals), target, rows, 0)

describe("bureauDesks", () => {
  it("orders a six-agent team breadth first and names its links", () => {
    const result = desks([
      terminal(1),
      terminal(2, { ledBy: "01", process: "codex" }),
      terminal(3, { ledBy: "01", process: "agy" }),
      terminal(4, { ledBy: "02" }),
      terminal(5, { ledBy: "02" }),
      terminal(6, { ledBy: "03" }),
    ])
    expect(
      result.map(({ terminalId, role, ledBy, leads }) => ({ terminalId, role, ledBy, leads })),
    ).toEqual([
      { terminalId: "01", role: "chef", ledBy: null, leads: ["02", "03"] },
      { terminalId: "02", role: "sous-chef", ledBy: "01", leads: ["04", "05"] },
      { terminalId: "03", role: "sous-chef", ledBy: "01", leads: ["06"] },
      { terminalId: "04", role: "ouvrier", ledBy: "02", leads: [] },
      { terminalId: "05", role: "ouvrier", ledBy: "02", leads: [] },
      { terminalId: "06", role: "ouvrier", ledBy: "03", leads: [] },
    ])
  })

  it("names a worker by its AI profile", () => {
    const result = desks([terminal(1), terminal(2, { ledBy: "01", profile: "deepseek" })])
    expect(result[1]).toMatchObject({ role: "ouvrier", ai: "deepseek" })
  })

  it("applies state precedence and detects failed exits", () => {
    const working = terminal(1, { agent: { working: true } })
    expect(desks([working])[0]?.state).toBe("working")
    expect(desks([terminal(1)])[0]?.state).toBe("idle")
    expect(desks([working], [update("01", "done")])[0]?.state).toBe("done")
    expect(desks([working], [update("01", "done"), trouble("01")])[0]?.state).toBe("error")
    expect(desks([working], [update("01", "done"), trouble("01"), ask("01")])[0]?.state).toBe(
      "waiting",
    )
    const asking = terminal(1, {
      agent: { working: false, attention: { kind: "permission", count: 1 } },
    })
    expect(desks([asking])[0]?.state).toBe("waiting")
    expect(desks([terminal(1, { state: "exited", exitCode: 1, signal: null })])[0]?.state).toBe(
      "error",
    )
  })

  it("chooses title, latest update, and fallback; truncates by characters", () => {
    expect(
      desks(
        [terminal(1, { name: "Titre", titleSource: { kind: "agent", by: "agent" } })],
        [update("01", "told")],
      )[0]?.bubble,
    ).toBe("Titre")
    expect(
      desks([terminal(1, { name: "Murmur", titleSource: { kind: "murmur" } })])[0]?.bubble,
    ).toBe("Murmur")
    expect(
      desks([terminal(1)], [update("01", "told", "Ancien"), update("01", "told", "Récent", 2)])[0]
        ?.bubble,
    ).toBe("Récent")
    expect(desks([terminal(1)], [update("01", "told", "x".repeat(61))])[0]?.bubble).toBe(
      `${"x".repeat(59)}…`,
    )
    expect(desks([terminal(1)])[0]?.bubble).toBe("au repos")
  })

  it("omits shells and detaches workers from an exited lead", () => {
    const shell = terminal(3, { process: "pwsh", agentRan: false })
    const result = desks([
      terminal(1, { state: "exited", exitCode: 0, signal: null }),
      terminal(2, { ledBy: "01" }),
      shell,
    ])
    expect(result.map((desk) => [desk.terminalId, desk.role, desk.ledBy])).toEqual([
      ["01", "solo", null],
      ["02", "solo", null],
    ])
  })
})
