import {
  decideAutoReply,
  defaultAutoReplyCommands,
  type AutoReplyLogEntry,
} from "@novadeck/core/agents/auto-reply"
import { rowKey, type Inbox } from "@novadeck/core/inbox"

import { appendAutoReplyLog, type UiStore } from "./ui-store"

// Watches Inbox rows and automatically answers those permitted by each terminal's
// auto-reply level, logging every validation to that terminal's journal.
export const watchAutoReply = (
  inbox: Inbox | undefined,
  ui: UiStore,
  {
    now = Date.now,
    rootOf = () => null,
  }: {
    readonly now?: () => number
    // The project folder a row's edits must stay in; null when unknown.
    readonly rootOf?: (projectId: string) => string | null
  } = {},
): (() => void) => {
  if (!inbox) return () => {}
  const attempted = new Set<string>()
  // Answers sent and not yet settled: logged once the row settles or leaves the Inbox, or
  // logged as failed when the answer ends without settling it (left to the person).
  const pending = new Map<
    string,
    { terminalId: string; entry: AutoReplyLogEntry; answering: boolean }
  >()

  const settle = (inboxState: ReturnType<Inbox["state"]["getSnapshot"]>): void => {
    for (const [key, sent] of pending) {
      const row = inboxState.items.find((item) => rowKey(item) === key)
      if (!row || row.settled) {
        pending.delete(key)
        appendAutoReplyLog(ui, sent.terminalId, sent.entry)
      } else if (inboxState.answering[row.id]) {
        sent.answering = true
      } else if (sent.answering) {
        pending.delete(key)
        appendAutoReplyLog(ui, sent.terminalId, {
          ...sent.entry,
          answer: `Échec, laissé à la personne (${sent.entry.answer})`,
        })
      }
    }
  }

  const evaluate = (): void => {
    const inboxState = inbox.state.getSnapshot()
    const uiState = ui.getSnapshot()
    const allowedCommands = uiState.preferences.autoReplyCommands ?? defaultAutoReplyCommands
    settle(inboxState)

    for (const row of inboxState.items) {
      if (row.settled || inboxState.answering[row.id]) continue
      const level = uiState.autoReplyLevels[row.source.terminalId] ?? "manual"
      if (level === "manual") continue
      const key = rowKey(row)
      if (attempted.has(key)) continue
      const decision = decideAutoReply(row, level, allowedCommands, rootOf(row.source.projectId))
      if (!decision) continue
      attempted.add(key)
      pending.set(key, {
        terminalId: row.source.terminalId,
        answering: false,
        entry: {
          id: key,
          at: now(),
          question: decision.question,
          answer: decision.answerLabel,
          level,
        },
      })
      inbox.answer(row.id, decision.answer)
    }
  }

  evaluate()
  const stopInbox = inbox.state.subscribe(evaluate)
  const stopUi = ui.subscribe(evaluate)
  return () => {
    stopInbox()
    stopUi()
  }
}
