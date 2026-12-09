import type { AgentAccount } from "@novadeck/core/agents/account-usage"
import type { InboxRow } from "@novadeck/core/inbox"
import { render } from "@novadeck/test-kit/render"
import { act } from "react"
import { vi } from "vitest"

import { describe, expect, it } from "../test"
import { RightPanel } from "./RightPanel"

const account = (program: string, name: string, used: number): AgentAccount => {
  const busiest = { key: "5h", name: "5h", label: "5h", minutes: 300, used, resetsAt: null }
  return { kind: "windows", program, name, windows: [busiest], busiest }
}

const notification = (id: string, at: number): InboxRow => ({
  id,
  at,
  kind: "update",
  seen: false,
  stopped: false,
  source: {
    projectId: "project",
    workspaceSessionId: "session",
    terminalId: "codex",
    agent: "codex",
    handle: "coder",
    title: "Test quotas",
    projectName: "Project",
  },
  update: { type: "done", subject: id, body: "" },
})

describe("the right panel", () => {
  it("formats the daily token total in thousands", () => {
    const page = render(
      <RightPanel accounts={[]} tokens={182_000} details={null} notifications={[]} />,
    )
    expect(page.container.textContent).toContain("Jetons du jour182 k")
  })

  it("shows the two busiest accounts, tokens awaiting data and newest notifications first", () => {
    const open = vi.fn<(id: string) => void>()
    const page = render(
      <RightPanel
        accounts={[
          account("claude", "Claude", 0.35),
          account("codex", "Codex", 0.91),
          account("agy", "Antigravity", 0.63),
        ]}
        details={<a href="/quotas">Détails ›</a>}
        notifications={[notification("Premier", 1), notification("Dernier", 2)]}
        openNotification={open}
      />,
    )
    expect(
      [...page.container.querySelectorAll(".right-panel-quota-label span")].map(
        (row) => row.textContent,
      ),
    ).toEqual(["Codex · 5 h", "Antigravity · 5 h"])
    expect(page.container.querySelector("a")?.getAttribute("href")).toBe("/quotas")
    expect(page.container.textContent).toContain("Jetons du jour—")
    const notices = [...page.container.querySelectorAll("li button")]
    expect(notices.map((row) => row.textContent)).toEqual(["Dernier", "Premier"])
    act(() => (notices[0] as HTMLButtonElement).click())
    expect(open).toHaveBeenCalledWith("Dernier")
  })

  it("shows the empty quota and notification states", () => {
    const page = render(<RightPanel accounts={[]} details={null} notifications={[]} />)
    expect(page.container.textContent).toContain("Aucune fenêtre disponible.")
    expect(page.container.textContent).toContain("Aucune notification.")
  })
})
