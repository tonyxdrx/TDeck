import { optionExtras } from "@novadeck/core/conversation/extras"
import type { AgentName } from "@novadeck/core/harnesses"
import type { ClosedTerminal } from "@novadeck/core/history"
import { inboxType, type InboxAnswer, type InboxRow } from "@novadeck/core/inbox"
import type { TerminalMetadata } from "@novadeck/core/types"
import type { Work } from "@novadeck/core/works"

import { agentName, clock } from "../inbox/inbox-text"
import { projectPath } from "../sidebar/files-works"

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
      readonly prompt: string
    }
  | {
      readonly kind: "file"
      readonly path: string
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
  readonly at: number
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
      const plainIndex = optionExtras(row.request.kind, dialog.options).findIndex(
        (extra) => extra.role === "yes",
      )
      if (plainIndex === -1) return null
      return {
        kind: "request",
        answer: { type: "choice", dialog: dialog.id, option: dialog.options[plainIndex]!.id },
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
    count: new Set(list.map((row) => row.source.terminalId)).size,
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

const isAbsolutePath = (path: string): boolean =>
  path.startsWith("/") ||
  path.startsWith("\\") ||
  path.startsWith("~/") ||
  path.startsWith("~\\") ||
  /^[a-z]:[\\/]/i.test(path)

const slashed = (path: string): string => path.replaceAll("\\", "/").replace(/\/+$/, "")

const relativeToRoot = (root: string, path: string): string | undefined => {
  const top = slashed(root)
  const file = slashed(path)
  if (!top) return undefined
  const windows = /^[a-z]:\//i.test(top)
  const fold = (value: string): string => (windows ? value.toLowerCase() : value)
  if (!fold(file).startsWith(`${fold(top)}/`)) return undefined
  return file.slice(top.length + 1)
}

const resolveWrotePath = (
  wrote: string,
  projectWorks: readonly Work[],
  projectDirectory?: string,
): string | undefined => {
  if (!isAbsolutePath(wrote)) return wrote
  for (const work of projectWorks) {
    const insideWork = relativeToRoot(work.root, wrote)
    if (insideWork !== undefined) {
      const mapped = projectPath(work.folder!, insideWork)
      if (mapped) return mapped
    }
  }
  return projectDirectory ? relativeToRoot(projectDirectory, wrote) : undefined
}

// A deleted file can't be opened, but its removal still changes the code graph.
const workFiles = (works: readonly Work[], withDeleted = false): Map<string, number> => {
  const files = new Map<string, number>()
  for (const { folder, files: changes } of works) {
    if (!folder) continue
    for (const file of changes) {
      if (file.status === "deleted" && !withDeleted) continue
      const path = projectPath(folder, file.path)
      if (path && !files.has(path)) files.set(path, file.changedAt)
    }
  }
  return files
}

const worksInProject = (works: readonly Work[], projectId: string): readonly Work[] =>
  works.filter((work) => work.projectId === projectId && work.folder !== undefined)

export const deriveChangedFiles = (
  works: readonly Work[],
  projectId: string,
): readonly string[] => [...workFiles(worksInProject(works, projectId), true).keys()]

export const deriveRecentFiles = (
  works: readonly Work[],
  terminals: readonly TerminalMetadata[],
  projectId: string,
  projectDirectory?: string,
  now: number = Date.now(),
): readonly RecentFile[] => {
  const projectWorks = worksInProject(works, projectId)
  const files = workFiles(projectWorks)
  for (const terminal of terminals) {
    const wrote = terminal.state === "running" ? terminal.agent?.wrote : undefined
    if (!wrote) continue
    const path = resolveWrotePath(wrote, projectWorks, projectDirectory)
    if (!path || files.has(path)) continue
    // A file the agent writes before its first turn ends is being written now.
    files.set(
      path,
      (terminal.state === "running" ? terminal.agent?.lastTurn?.at : undefined) ?? now,
    )
  }

  return [...files]
    .map(([path, at]) => ({ path, label: path, at }))
    .toSorted((a, b) => b.at - a.at)
    .slice(0, 4)
}

export const deriveSuggestion = (
  terminals: readonly TerminalMetadata[],
  rows: readonly InboxRow[],
  recentFiles: readonly RecentFile[],
  projectId: string,
  now: number = Date.now(),
): HomeSuggestion | null => {
  for (const terminal of terminals) {
    const agent = terminalAgent(terminal)
    if (!agent) continue
    const turn = terminal.state === "running" ? terminal.agent?.lastTurn : undefined
    const completedRunning =
      terminal.state === "running" &&
      terminal.agent !== undefined &&
      !terminal.agent.working &&
      turn?.outcome === "completed" &&
      isSameDay(turn.at, now)
    if (completedRunning) {
      const label = agentName(agent)
      return {
        kind: "focus",
        terminalId: terminal.id,
        agent,
        text: `${label} a fini « ${terminal.name} » : lancer le skill review sur ses changements ?`,
        cta: "Lancer la revue",
        prompt: "/review",
      }
    }
  }

  const doneRow = rows.find(
    (row) =>
      row.source.projectId === projectId &&
      !row.settled &&
      row.kind === "update" &&
      row.update.type === "done" &&
      isSameDay(row.at, now),
  )
  if (doneRow) {
    const label = agentName(doneRow.source.agent)
    return {
      kind: "focus",
      terminalId: doneRow.source.terminalId,
      agent: doneRow.source.agent,
      text: `${label} a terminé « ${doneRow.source.title} » : lancer le skill review sur ses changements ?`,
      cta: "Lancer la revue",
      prompt: "/review",
    }
  }

  const todayFiles = recentFiles.filter((file) => isSameDay(file.at, now))
  if (todayFiles.length > 0) {
    const first = todayFiles[0]!
    return {
      kind: "file",
      path: first.path,
      text: `${todayFiles.length} fichier${todayFiles.length > 1 ? "s" : ""} modifié${todayFiles.length > 1 ? "s" : ""} : ouvrir ${first.label} ?`,
      cta: "Ouvrir le fichier",
    }
  }

  return null
}

const isSameDay = (at: number, now: number): boolean => {
  const a = new Date(at)
  const b = new Date(now)
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

export const deriveDayFeed = (
  terminals: readonly TerminalMetadata[],
  rows: readonly InboxRow[],
  works: readonly Work[],
  history: readonly ClosedTerminal[],
  projectId: string,
  now: number = Date.now(),
): readonly DayFeedEvent[] => {
  const events: DayFeedEvent[] = []

  for (const row of rows) {
    if (row.source.projectId !== projectId || !isSameDay(row.at, now)) continue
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
    const turn = terminal.state === "running" ? terminal.agent?.lastTurn : undefined
    if (!turn || !isSameDay(turn.at, now)) continue
    const label = agentName(terminalAgent(terminal) ?? "claude")
    if (turn.outcome === "completed") {
      events.push({
        id: `turn-${terminal.id}`,
        at: turn.at,
        time: clock(turn.at),
        text: `${label} · ${terminal.name} terminé`,
      })
    } else if (turn.outcome === "failed") {
      events.push({
        id: `turn-${terminal.id}`,
        at: turn.at,
        time: clock(turn.at),
        text: `${label} · ${terminal.name} en erreur`,
      })
    }
  }

  for (const work of works) {
    if (work.projectId !== projectId || !work.folder) continue
    for (const file of work.files) {
      if (!isSameDay(file.changedAt, now)) continue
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
    if (closed.projectId !== projectId || !isSameDay(closed.closedAt, now)) continue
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
    .slice(0, 3)
}
