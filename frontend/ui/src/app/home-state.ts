import type { AgentName } from "@novadeck/core/harnesses"
import type { ClosedTerminal } from "@novadeck/core/history"
import { inboxType, type InboxAnswer, type InboxRow } from "@novadeck/core/inbox"
import type { TerminalMetadata } from "@novadeck/core/types"
import type { Work } from "@novadeck/core/works"

import { agentName, clock } from "../inbox/inbox-text"
import { projectPath } from "../sidebar/files-works"
import { absolutePath } from "./commands/files"

export type WaitingItem = {
  readonly rowId: string
  readonly terminalId: string
  readonly agent: AgentName
  readonly agentLabel: string
  readonly title: string
  readonly excerpt: string
  readonly quickApprove: InboxAnswer | null
}

export type HomeSuggestion =
  | {
      readonly kind: "focus"
      readonly terminalId: string
      readonly agent: AgentName
      readonly text: string
      readonly cta: string
    }
  | {
      readonly kind: "file"
      readonly path: string
      readonly copy: string | undefined
      readonly text: string
      readonly cta: string
    }

export type DayFeedEvent = {
  readonly id: string
  readonly at: number
  readonly time: string
  readonly text: string
}

export type RecentFile = {
  readonly path: string
  readonly label: string
  readonly copy: string | undefined
}

const capitalize = (text: string): string =>
  text.length === 0 ? text : text[0]!.toUpperCase() + text.slice(1)

export const formatHomeDate = (now: number): string =>
  capitalize(
    new Intl.DateTimeFormat("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
    }).format(now),
  )

export const agentCssToken = (agent: AgentName): string =>
  agent === "claude"
    ? "var(--agent-claude)"
    : agent === "codex"
      ? "var(--agent-codex)"
      : "var(--agent-gemini)"

const isWaitingRow = (row: InboxRow): boolean =>
  !row.settled && !row.snoozed && inboxType(row) !== "update"

const excerptOfRow = (row: InboxRow): string => {
  if (row.kind === "request") {
    const { request } = row
    if (request.dialog?.type === "raw") {
      return request.dialog.text
        .split("\n")
        .map((line) => line.trimEnd())
        .filter((line) => line.length > 0)
        .slice(-4)
        .join("\n")
    }
    if (request.dialog?.type === "choices") {
      return [request.dialog.title, request.dialog.detail].filter(Boolean).join("\n")
    }
    if (request.dialog?.type === "questions") {
      return request.dialog.questions
        .map((q) => q.question)
        .slice(0, 3)
        .join("\n")
    }
    return request.subject ?? request.tool
  }
  if (row.kind === "ask") {
    return [row.ask.subject, row.ask.body].filter(Boolean).join("\n").slice(0, 240)
  }
  if (row.kind === "held") {
    return `${row.held.from.title} → ${row.held.to.title}\n${row.held.text}`
  }
  if (row.kind === "trouble") {
    if (row.trouble.type === "failed") return row.trouble.error ?? "Le tour s'est arrêté en erreur."
    if (row.trouble.type === "stuck") return row.trouble.summary
    if (row.trouble.type === "limit") return "Limite d'utilisation atteinte."
    return `${row.trouble.count} message(s) en attente.`
  }
  return ""
}

const quickApproveOfRow = (row: InboxRow): InboxAnswer | null => {
  if (row.kind === "request" && row.request.kind !== "question") {
    const dialog = row.request.dialog
    if (dialog?.type === "choices" && dialog.options.length > 0) {
      return {
        kind: "request",
        answer: { type: "choice", dialog: dialog.id, option: dialog.options[0]!.id },
      }
    }
  }
  if (row.kind === "held") {
    return { kind: "held", action: "release" }
  }
  if (row.kind === "ask" && row.ask.shape.type === "action") {
    return { kind: "ask", answer: { type: "done" } }
  }
  return null
}

export const selectWaitingAgents = (
  rows: readonly InboxRow[],
  projectId: string,
): { readonly count: number; readonly primary: WaitingItem | null } => {
  const open = rows.filter(isWaitingRow)
  const scoped = open.filter((row) => row.source.projectId === projectId)
  const list = scoped.length > 0 ? scoped : open
  const first = list[0]
  if (!first) return { count: 0, primary: null }
  return {
    count: list.length,
    primary: {
      rowId: first.id,
      terminalId: first.source.terminalId,
      agent: first.source.agent,
      agentLabel: agentName(first.source.agent),
      title: first.source.title,
      excerpt: excerptOfRow(first),
      quickApprove: quickApproveOfRow(first),
    },
  }
}

const terminalAgent = (terminal: TerminalMetadata): AgentName | undefined => {
  if (terminal.state === "sleeping") return terminal.agent
  if (terminal.process === "claude" || terminal.process === "codex" || terminal.process === "agy") {
    return terminal.process
  }
  return undefined
}

export const deriveRecentFiles = (
  works: readonly Work[],
  terminals: readonly TerminalMetadata[],
  projectId: string,
): readonly RecentFile[] => {
  const seen = new Set<string>()
  const collected: { path: string; label: string; copy: string | undefined; at: number }[] = []

  const projectWorks = works.filter(
    (work) => work.projectId === projectId && work.folder !== undefined,
  )
  for (const work of projectWorks) {
    for (const file of work.files) {
      if (file.status === "deleted") continue
      const path = projectPath(work.folder!, file.path)
      if (!path || seen.has(path)) continue
      seen.add(path)
      collected.push({
        path,
        label: path,
        copy: absolutePath(work.root, file.path),
        at: file.changedAt,
      })
    }
  }

  for (const terminal of terminals) {
    const wrote = terminal.state === "running" ? terminal.agent?.wrote : undefined
    if (!wrote || seen.has(wrote)) continue
    seen.add(wrote)
    collected.push({
      path: wrote,
      label: wrote.split(/[\\/]/).at(-1) ?? wrote,
      copy: undefined,
      at: (terminal.state === "running" ? terminal.agent?.lastTurn?.at : undefined) ?? 0,
    })
  }

  return collected
    .toSorted((a, b) => b.at - a.at)
    .slice(0, 4)
    .map(({ path, label, copy }) => ({ path, label, copy }))
}

export const deriveSuggestion = (
  terminals: readonly TerminalMetadata[],
  rows: readonly InboxRow[],
  works: readonly Work[],
  projectId: string,
): HomeSuggestion | null => {
  for (const terminal of terminals) {
    const agent = terminalAgent(terminal)
    if (!agent) continue
    const completedRunning =
      terminal.state === "running" &&
      terminal.agent !== undefined &&
      !terminal.agent.working &&
      terminal.agent.lastTurn?.outcome === "completed"
    const sleepingDone = terminal.state === "sleeping"
    if (completedRunning || sleepingDone) {
      const label = agentName(agent)
      return {
        kind: "focus",
        terminalId: terminal.id,
        agent,
        text: `${label} a fini « ${terminal.name} » : ouvrir en Focus pour relire ?`,
        cta: "Ouvrir en Focus",
      }
    }
  }

  const doneRow = rows.find(
    (row) =>
      row.source.projectId === projectId &&
      !row.settled &&
      row.kind === "update" &&
      row.update.type === "done",
  )
  if (doneRow) {
    const label = agentName(doneRow.source.agent)
    return {
      kind: "focus",
      terminalId: doneRow.source.terminalId,
      agent: doneRow.source.agent,
      text: `${label} a terminé « ${doneRow.source.title} » : ouvrir en Focus ?`,
      cta: "Ouvrir en Focus",
    }
  }

  const files = deriveRecentFiles(works, terminals, projectId)
  if (files.length > 0) {
    const first = files[0]!
    return {
      kind: "file",
      path: first.path,
      copy: first.copy,
      text: `${files.length} fichier${files.length > 1 ? "s" : ""} modifié${files.length > 1 ? "s" : ""} : ouvrir ${first.label} ?`,
      cta: "Ouvrir le fichier",
    }
  }

  return null
}

export const deriveDayFeed = (
  terminals: readonly TerminalMetadata[],
  rows: readonly InboxRow[],
  works: readonly Work[],
  history: readonly ClosedTerminal[],
  projectId: string,
): readonly DayFeedEvent[] => {
  const events: DayFeedEvent[] = []

  for (const row of rows) {
    if (row.source.projectId !== projectId) continue
    const label = agentName(row.source.agent)
    const detail =
      row.kind === "update" && row.update.type === "done"
        ? `${label} a terminé ${row.source.title}`
        : `${label} · ${row.source.title}`
    events.push({
      id: `inbox-${row.id}`,
      at: row.at,
      time: clock(row.at),
      text: detail,
    })
  }

  for (const terminal of terminals) {
    const endAt = terminal.state === "running" ? terminal.agent?.lastTurn?.at : undefined
    if (endAt) {
      const label = agentName(terminalAgent(terminal) ?? "claude")
      events.push({
        id: `turn-${terminal.id}`,
        at: endAt,
        time: clock(endAt),
        text: `${label} · ${terminal.name} terminé`,
      })
    }
  }

  for (const work of works) {
    if (work.projectId !== projectId || !work.folder) continue
    for (const file of work.files) {
      const path = projectPath(work.folder, file.path)
      if (!path) continue
      events.push({
        id: `work-${work.terminalId}-${path}`,
        at: file.changedAt,
        time: clock(file.changedAt),
        text: `${path} modifié`,
      })
    }
  }

  for (const closed of history) {
    events.push({
      id: `history-${closed.id}`,
      at: closed.closedAt,
      time: clock(closed.closedAt),
      text: `${closed.title} fermé`,
    })
  }

  const seenTexts = new Set<string>()
  return events
    .toSorted((a, b) => b.at - a.at)
    .filter((event) => {
      if (seenTexts.has(event.text)) return false
      seenTexts.add(event.text)
      return true
    })
    .slice(0, 4)
}
