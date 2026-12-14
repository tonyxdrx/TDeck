import {
  emptyInbox,
  type Inbox,
  type InboxAnswer,
  type InboxRow,
  type InboxState,
} from "@novadeck/core/inbox"
import { createStore } from "@novadeck/core/store"

import { readPreferences } from "../preferences/preferences-storage"
import { describe, expect, it } from "../test"
import { watchAutoReply } from "./auto-reply-watcher"
import { createUiStore, initialUi, setAutoReplyLevel } from "./ui-store"

const makeUi = () =>
  createUiStore(
    initialUi({
      location: {
        route: {
          screen: "workspace",
          projectId: "p1",
          sessionId: "s1",
          view: "focus",
          terminal: "t1",
          panel: "terminals",
          dialog: null,
          section: null,
        },
        dialogDepth: 0,
        navigationType: "REPLACE",
      },
      preferences: readPreferences(),
    }),
  )

const permissionRow = (id: string, command: string, at = 1000): InboxRow => ({
  id,
  source: {
    projectId: "p1",
    workspaceSessionId: "s1",
    terminalId: "t1",
    handle: "oak",
    agent: "codex",
    title: "Agent",
    projectName: "Novadeck",
  },
  at,
  stopped: true,
  seen: false,
  kind: "request",
  request: {
    id,
    kind: "permission",
    tool: "exec_command",
    subject: command,
    choices: ["Yes, proceed.", "No"],
    subagent: false,
    answered: false,
    askedAt: at,
    dialog: {
      type: "choices",
      id: `d-${id}`,
      title: null,
      detail: null,
      options: [
        { id: "y", label: "Yes, proceed.", text: null },
        { id: "n", label: "No", text: null },
      ],
    },
  },
})

describe("watchAutoReply", () => {
  it("answers allowed commands in auto mode and records them in the terminal journal", () => {
    const store = createStore<InboxState>(emptyInbox)
    const answers: { id: string; answer: InboxAnswer }[] = []
    const inbox: Inbox = {
      state: store,
      see: () => {},
      answer: (id, answer) => answers.push({ id, answer }),
    }
    const ui = makeUi()
    const stop = watchAutoReply(inbox, ui, { now: () => 5000 })

    store.update(() => ({
      ...emptyInbox,
      items: [permissionRow("r1", "pnpm test")],
    }))
    expect(answers).toHaveLength(0)

    setAutoReplyLevel(ui, "t1", "auto")
    expect(answers).toHaveLength(1)
    expect(answers[0]).toEqual({
      id: "r1",
      answer: { kind: "request", answer: { type: "choice", dialog: "d-r1", option: "y" } },
    })
    expect(ui.getSnapshot().autoReplyLogs.t1).toEqual([
      {
        id: "r1@1000",
        at: 5000,
        question: "exec_command : pnpm test",
        answer: "Yes, proceed.",
        level: "auto",
      },
    ])

    // Dangerous command stays unanswered in auto mode, then gets answered in full mode.
    store.update(() => ({
      ...emptyInbox,
      items: [permissionRow("r2", "git push origin main", 2000)],
    }))
    expect(answers).toHaveLength(1)

    setAutoReplyLevel(ui, "t1", "full")
    expect(answers).toHaveLength(2)
    expect(ui.getSnapshot().autoReplyLogs.t1).toHaveLength(2)

    stop()
  })
})
