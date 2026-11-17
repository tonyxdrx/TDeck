import { critterLive } from "./derivations"
import { atTerminal, terminalDone, terminalNeed, type InboxRow } from "./inbox"
import { isAgentProgram } from "./terminals/process"
import type { TerminalMetadata, TerminalRoster, WorkspaceTarget } from "./types"

export type BureauState = "working" | "waiting" | "idle" | "done" | "error"
export type BureauRole = "chef" | "sous-chef" | "ouvrier" | "solo"
export type BureauDesk = {
  readonly terminalId: string
  readonly handle: string
  readonly ai: string
  readonly role: BureauRole
  readonly ledBy: string | null
  readonly leads: readonly string[]
  readonly state: BureauState
  readonly bubble: string
}

const agentOf = (each: TerminalMetadata): string => {
  if (each.state === "sleeping") return each.agent
  for (const program of [each.process, each.restoredProcess, each.command.split(/\s+/)[0]])
    if (program && isAgentProgram(program)) return program
  return "claude"
}

const liveLead = (each: TerminalMetadata): boolean =>
  each.state === "idle" ||
  each.state === "running" ||
  each.state === "sleeping" ||
  each.state === "finished"

const defaults: Record<BureauState, string> = {
  working: "au travail",
  waiting: "attend une réponse",
  idle: "au repos",
  done: "fini",
  error: "bloqué",
}

// The target identifies the session: Inbox rows can belong to another project or session.
export const bureauDesks = (
  roster: TerminalRoster,
  target: WorkspaceTarget,
  rows: readonly InboxRow[],
  now: number,
): readonly BureauDesk[] => {
  const agents = roster.terminals.filter(
    (each) =>
      each.handle &&
      (each.agentRan || critterLive(each) !== "gone" || isAgentProgram(each.restoredProcess ?? "")),
  )
  const byId = new Map(agents.map((each) => [each.id, each]))
  const parent = new Map<string, string>()
  for (const each of agents) {
    const lead = each.ledBy ? byId.get(each.ledBy) : undefined
    if (lead && lead.id !== each.id && liveLead(lead)) parent.set(each.id, lead.id)
  }
  const desks = agents.map((each): BureauDesk => {
    const at = { ...target, terminalId: each.id }
    const leads = agents
      .filter((other) => parent.get(other.id) === each.id)
      .map((other) => other.id)
    const ledBy = parent.get(each.id) ?? null
    // A permission, question or plan its hooks report waits on the person too, Inbox or not.
    const state: BureauState =
      terminalNeed(rows, at, now) || (each.state === "running" && each.agent?.attention)
        ? "waiting"
        : rows.some((row) => atTerminal(row, at) && row.kind === "trouble" && !row.settled) ||
            each.state === "failed" ||
            (each.state === "exited" && each.exitCode !== null && each.exitCode !== 0)
          ? "error"
          : terminalDone(rows, at)
            ? "done"
            : critterLive(each) === "working"
              ? "working"
              : "idle"
    const title =
      each.titleSource?.kind === "agent" || each.titleSource?.kind === "murmur"
        ? each.name.trim()
        : ""
    const latest = rows
      .filter((row) => atTerminal(row, at) && row.kind === "update" && row.update.subject.trim())
      .toSorted((a, b) => b.at - a.at)[0]
    const bubble =
      title || (latest?.kind === "update" ? latest.update.subject.trim() : "") || defaults[state]
    const chars = [...bubble]
    return {
      terminalId: each.id,
      handle: each.handle!,
      ai: each.profile ?? agentOf(each),
      role: ledBy ? (leads.length ? "sous-chef" : "ouvrier") : leads.length ? "chef" : "solo",
      ledBy,
      leads,
      state,
      bubble: chars.length > 60 ? `${chars.slice(0, 59).join("")}…` : bubble,
    }
  })
  const ordered: BureauDesk[] = []
  const queue = desks.filter((desk) => desk.role === "chef")
  while (queue.length) {
    const desk = queue.shift()!
    if (ordered.includes(desk)) continue
    ordered.push(desk)
    queue.push(...desks.filter((child) => child.ledBy === desk.terminalId))
  }
  return [
    ...ordered,
    ...desks.filter((desk) => !ordered.includes(desk) && desk.role !== "solo"),
    ...desks.filter((desk) => desk.role === "solo"),
  ]
}
