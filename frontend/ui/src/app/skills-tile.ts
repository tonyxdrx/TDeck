import type { AgentName } from "@novadeck/core/harnesses"

export type SkillItem = {
  readonly name: string
  readonly description: string | null
  readonly theme: string | null
  readonly path: string
}

export type SkillUsageEntry = {
  readonly skill: string
  readonly agent: AgentName
  readonly count: number
  readonly lastUsedAt: number | null
}

export type SkillStartupCount = {
  readonly agent: AgentName
  readonly count: number
}

export type SkillUsageReport = {
  readonly entries: readonly SkillUsageEntry[]
  readonly startupCounts: readonly SkillStartupCount[]
  readonly partialAgents?: readonly AgentName[]
  readonly completeAgents?: readonly AgentName[]
}

export const formatSkillDate = (timestamp: number | null): string =>
  timestamp === null
    ? "date inconnue"
    : new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" }).format(
        new Date(timestamp),
      )

export const agentHasSkillTraces = (
  report: SkillUsageReport | null | undefined,
  agent: AgentName,
): boolean =>
  Boolean(
    report &&
    (report.entries.some((entry) => entry.agent === agent) ||
      report.startupCounts.some((entry) => entry.agent === agent && entry.count > 0)),
  )

const normalize = (value: string) => value.replaceAll("\\", "/").replace(/\/+$/, "")

// Only project files can be opened through the current project-file command.
export const projectSkillPath = (root: string | undefined, path: string): string | undefined => {
  if (!root) return undefined
  const parent = normalize(root)
  const file = normalize(path)
  const windows = /^[a-z]:\//i.test(parent)
  if (
    !(windows
      ? file.toLowerCase().startsWith(`${parent.toLowerCase()}/`)
      : file.startsWith(`${parent}/`))
  )
    return undefined
  return file.slice(parent.length + 1)
}
