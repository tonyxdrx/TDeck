import { describe, expect, it } from "vitest"

import type { ChatRequest } from "../conversation"
import type { InboxRow } from "../inbox"
import {
  decideAutoReply,
  defaultAutoReplyCommands,
  formatAutoReplyTime,
  isAllowedAutoCommand,
  parseAutoReplyCommands,
} from "./auto-reply"

const baseSource = {
  projectId: "p1",
  workspaceSessionId: "s1",
  terminalId: "t1",
  handle: "oak",
  agent: "claude" as const,
  title: "Agent",
  projectName: "Novadeck",
}

const requestRow = (
  request: ChatRequest,
  agent: "claude" | "codex" | "agy" = "claude",
): InboxRow => ({
  id: `request:${request.id}`,
  source: { ...baseSource, agent },
  at: 1000,
  stopped: true,
  seen: false,
  kind: "request",
  request,
})

describe("auto-reply rules", () => {
  it("never answers in manual mode", () => {
    const row = requestRow({
      id: "r1",
      kind: "plan",
      tool: "ExitPlanMode",
      subject: null,
      choices: ["Yes"],
      subagent: false,
      answered: false,
      askedAt: 1000,
      dialog: {
        type: "choices",
        id: "d1",
        title: null,
        detail: null,
        options: [{ id: "o1", label: "Yes, implement this plan", text: null }],
      },
    })
    expect(decideAutoReply(row, "manual")).toBeNull()
  })

  it("leaves MCP tools (mail, publishing) to the person in auto mode", () => {
    const row = requestRow({
      id: "r-mcp",
      kind: "permission",
      tool: "mcp__mail__create_draft",
      subject: null,
      choices: ["Yes", "No"],
      subagent: false,
      answered: false,
      askedAt: 1000,
      dialog: {
        type: "choices",
        id: "d1",
        title: null,
        detail: null,
        options: [{ id: "y", label: "Yes", text: null }],
      },
    })
    expect(decideAutoReply(row, "auto")).toBeNull()
  })

  it("approves plans, reads and project edits in auto mode across all 3 harnesses", () => {
    const claudeEdit = requestRow(
      {
        id: "r-claude",
        kind: "permission",
        tool: "Edit",
        subject: "src/app.ts",
        choices: ["Yes", "No"],
        subagent: false,
        answered: false,
        askedAt: 1000,
        dialog: {
          type: "choices",
          id: "d1",
          title: null,
          detail: null,
          options: [
            { id: "y", label: "Yes", text: null },
            { id: "n", label: "No", text: null },
          ],
        },
      },
      "claude",
    )
    const codexPatch = requestRow(
      {
        id: "r-codex",
        kind: "permission",
        tool: "apply_patch",
        subject: "src/app.ts",
        choices: ["Yes, proceed"],
        subagent: false,
        answered: false,
        askedAt: 1000,
        dialog: {
          type: "choices",
          id: "d2",
          title: null,
          detail: "*** Begin Patch\n*** Update File: src/app.ts\n@@\n-a\n+b\n*** End Patch",
          options: [{ id: "y", label: "Yes, proceed.", text: null }],
        },
      },
      "codex",
    )
    const agyCreate = requestRow(
      {
        id: "r-agy",
        kind: "permission",
        tool: "write_to_file",
        subject: "src/new.ts",
        choices: ["Yes, allow creation"],
        subagent: false,
        answered: false,
        askedAt: 1000,
        dialog: {
          type: "choices",
          id: "d3",
          title: null,
          detail: null,
          options: [{ id: "y", label: "Yes, allow creation", text: null }],
        },
      },
      "agy",
    )

    expect(decideAutoReply(claudeEdit, "auto")?.answerLabel).toBe("Yes")
    expect(decideAutoReply(codexPatch, "auto")?.answerLabel).toBe("Yes, proceed.")
    expect(decideAutoReply(agyCreate, "auto")?.answerLabel).toBe("Yes, allow creation")
  })

  it("allows whitelisted commands in auto mode and blocks push, delete, network, and unlisted", () => {
    const cmdRow = (command: string): InboxRow =>
      requestRow({
        id: `cmd:${command}`,
        kind: "permission",
        tool: "Bash",
        subject: command,
        choices: ["Yes", "No"],
        subagent: false,
        answered: false,
        askedAt: 1000,
        dialog: {
          type: "choices",
          id: "d1",
          title: null,
          detail: null,
          options: [
            { id: "y", label: "Yes", text: null },
            { id: "n", label: "No", text: null },
          ],
        },
      })

    expect(decideAutoReply(cmdRow("pnpm test --filter core"), "auto")).not.toBeNull()
    expect(decideAutoReply(cmdRow("git status"), "auto")).not.toBeNull()

    expect(decideAutoReply(cmdRow("git push origin main"), "auto")).toBeNull()
    expect(decideAutoReply(cmdRow("rm -rf dist"), "auto")).toBeNull()
    expect(decideAutoReply(cmdRow("curl https://example.com"), "auto")).toBeNull()
    expect(decideAutoReply(cmdRow("pnpm test && rm -rf /"), "auto")).toBeNull()
    expect(decideAutoReply(cmdRow("python script.py"), "auto")).toBeNull()
  })

  it("validates all readable questions and dangerous commands in full auto mode", () => {
    const dangerous = requestRow({
      id: "r-push",
      kind: "permission",
      tool: "Bash",
      subject: "git push",
      choices: ["Yes", "No"],
      subagent: false,
      answered: false,
      askedAt: 1000,
      dialog: {
        type: "choices",
        id: "d1",
        title: null,
        detail: null,
        options: [
          { id: "y", label: "Yes", text: null },
          { id: "n", label: "No", text: null },
        ],
      },
    })
    expect(decideAutoReply(dangerous, "full")?.answerLabel).toBe("Yes")

    const askRow: InboxRow = {
      id: "ask:1",
      source: baseSource,
      at: 1000,
      stopped: true,
      seen: false,
      kind: "ask",
      ask: {
        subject: "Continuer ?",
        body: "Détails",
        details: null,
        hardToUndo: "Irréversible",
        shape: { type: "text" },
      },
    }
    expect(decideAutoReply(askRow, "auto")).toBeNull()
    expect(decideAutoReply(askRow, "full")?.answerLabel).toBe("Oui")
  })

  it("parses custom allowed commands and formats timestamps", () => {
    expect(parseAutoReplyCommands("pnpm test\n cargo check , git status")).toEqual([
      "pnpm test",
      "cargo check",
      "git status",
    ])
    expect(isAllowedAutoCommand("cargo check --all", ["cargo check"])).toBe(true)
    expect(isAllowedAutoCommand("git push", [...defaultAutoReplyCommands, "git push"])).toBe(false)
    expect(formatAutoReplyTime(new Date(2026, 0, 1, 9, 5, 7).getTime())).toBe("09:05:07")
  })
})

describe("auto-reply holes found in control (6ec34c27)", () => {
  const permission = (tool: string, subject: string | null, detail: string | null = null) =>
    requestRow({
      id: "r",
      kind: "permission",
      tool,
      subject,
      choices: ["Yes", "No"],
      subagent: false,
      answered: false,
      askedAt: 1000,
      dialog: {
        type: "choices",
        id: "d",
        title: null,
        detail,
        options: [{ id: "y", label: "Yes", text: null }],
      },
    })

  it("refuses a single & chain and tools' exec flags", () => {
    expect(isAllowedAutoCommand("ls & python script.py")).toBe(false)
    expect(isAllowedAutoCommand("rg --pre python motif .")).toBe(false)
    expect(isAllowedAutoCommand("git diff --output=x")).toBe(false)
    expect(isAllowedAutoCommand("git diff -o x")).toBe(false)
    expect(isAllowedAutoCommand("git diff -ofichier")).toBe(false)
  })

  it("refuses edits with no path, a parent folder, secrets or outside the project root", () => {
    expect(decideAutoReply(permission("Edit", null), "auto")).toBeNull()
    expect(decideAutoReply(permission("Edit", "../secret"), "auto")).toBeNull()
    expect(decideAutoReply(permission("Edit", "/repo/src/x.ts"), "auto")).toBeNull()
    expect(decideAutoReply(permission("apply_patch", "src/a.ts"), "auto")).toBeNull()
    const sneaky = "*** Update File: src/a.ts\n*** Add File: ../hors-projet"
    expect(decideAutoReply(permission("apply_patch", "src/a.ts", sneaky), "auto")).toBeNull()
    expect(decideAutoReply(permission("Write", "C:\\Users\\me\\.ssh\\id"), "auto")).toBeNull()
    expect(
      decideAutoReply(permission("Edit", "/home/me/x.ts"), "auto", undefined, "/repo"),
    ).toBeNull()
    expect(
      decideAutoReply(permission("Edit", "/repo/src/x.ts"), "auto", undefined, "/repo"),
    ).not.toBeNull()
  })

  it("refuses a patch that deletes a file", () => {
    expect(
      decideAutoReply(permission("apply_patch", "src/a.ts", "*** Delete File: src/a.ts"), "auto"),
    ).toBeNull()
  })

  it("refuses a recommended answer that pushes or deletes", () => {
    const row = requestRow({
      id: "q",
      kind: "question",
      tool: "AskUserQuestion",
      subject: null,
      choices: [],
      subagent: false,
      answered: false,
      askedAt: 1000,
      dialog: {
        type: "questions",
        id: "d",
        questions: [
          {
            id: "q1",
            question: "Next?",
            options: [{ id: "a", label: "Supprimer les fichiers (Recommended)" }],
          },
        ],
      },
    } as unknown as ChatRequest)
    expect(decideAutoReply(row, "auto")).toBeNull()
  })
})
