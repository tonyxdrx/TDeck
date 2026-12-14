import { decideAutoReply, defaultAutoReplyCommands } from "@novadeck/core/agents/auto-reply"
import { rowKey, type Inbox } from "@novadeck/core/inbox"

import { appendAutoReplyLog, type UiStore } from "./ui-store"

// Watches Inbox rows and automatically answers those permitted by each terminal's
// auto-reply level, logging every validation to that terminal's journal.
export const watchAutoReply = (
  inbox: Inbox | undefined,
  ui: UiStore,
  { now = Date.now }: { readonly now?: () => number } = {},
): (() => void) => {
  if (!inbox) return () => {}
  const attempted = new Set<string>()

  const evaluate = (): void => {
    const inboxState = inbox.state.getSnapshot()
    const uiState = ui.getSnapshot()
    const allowedCommands = uiState.preferences.autoReplyCommands ?? defaultAutoReplyCommands

    for (const row of inboxState.items) {
      if (row.settled || inboxState.answering[row.id]) continue
      const level = uiState.autoReplyLevels[row.source.terminalId] ?? "manual"
      if (level === "manual") continue
      const key = rowKey(row)
      if (attempted.has(key)) continue
      const decision = decideAutoReply(row, level, allowedCommands)
      if (!decision) continue
      attempted.add(key)
      inbox.answer(row.id, decision.answer)
      appendAutoReplyLog(ui, row.source.terminalId, {
        id: key,
        at: now(),
        question: decision.question,
        answer: decision.answerLabel,
        level,
      })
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
