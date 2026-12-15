import { open, stat } from "node:fs/promises"

import type { AgentName } from "@novadeck/protocol"

import { harnesses } from "./registry.js"

export type SkillUsageSource = {
  readonly agent: AgentName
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
  readonly entries: SkillUsageEntry[]
  readonly startupCounts: SkillStartupCount[]
  readonly partialAgents: AgentName[]
  readonly completeAgents: AgentName[]
}

const maxFiles = 50
const maxBytesPerFile = 2 * 1024 * 1024
const skillPathPattern = /[/\\]skills[/\\]([^/\\\s"'`]+)[/\\]SKILL\.md\b/i
const codexSkillTag = /<skill\b[^>]*\bname=["']([^"']+)["'][^>]*>|<skill>\s*<name>([^<]+)<\/name>/i

const readBoundedLines = async (
  path: string,
): Promise<{ lines: readonly string[]; partial: boolean }> => {
  const file = await open(path, "r").catch(() => undefined)
  if (!file) return { lines: [], partial: true }
  try {
    const { size } = await file.stat()
    const start = Math.max(0, size - maxBytesPerFile)
    const buffer = Buffer.alloc(maxBytesPerFile)
    const { bytesRead } = await file.read(buffer, 0, maxBytesPerFile, start)
    const lines = buffer.subarray(0, bytesRead).toString("utf8").split(/\r?\n/)
    if (start > 0) lines.shift()
    return { lines, partial: start > 0 }
  } catch {
    return { lines: [], partial: true }
  } finally {
    await file.close()
  }
}

const skillFromDetail = (detail: string): string | undefined => {
  const match = skillPathPattern.exec(detail)
  return match?.[1]?.trim() || undefined
}

const codexSkillFromContextLine = (
  line: string,
): { readonly skill: string; readonly at: number | null } | undefined => {
  if (!line.includes("<skill")) return undefined
  try {
    const parsed = JSON.parse(line) as {
      timestamp?: unknown
      payload?: { content?: readonly { text?: unknown }[] }
    }
    const at =
      typeof parsed.timestamp === "string"
        ? Date.parse(parsed.timestamp)
        : typeof parsed.timestamp === "number"
          ? parsed.timestamp
          : null
    const text = (parsed.payload?.content ?? [])
      .map((part) => (typeof part.text === "string" ? part.text : ""))
      .join("\n")
    const match = codexSkillTag.exec(text)
    const skill = (match?.[1] ?? match?.[2])?.trim()
    return skill ? { skill, at: Number.isFinite(at) ? at : null } : undefined
  } catch {
    return undefined
  }
}

const recordHit = (
  hits: Map<string, SkillUsageEntry>,
  agent: AgentName,
  skill: string,
  at: number | null,
): void => {
  const key = `${agent}\0${skill}`
  const existing = hits.get(key)
  const lastUsedAt =
    existing?.lastUsedAt !== null && existing?.lastUsedAt !== undefined
      ? at !== null
        ? Math.max(existing.lastUsedAt, at)
        : existing.lastUsedAt
      : at
  hits.set(key, {
    skill,
    agent,
    count: (existing?.count ?? 0) + 1,
    lastUsedAt,
  })
}

/** Reads bounded transcript files with each harness's decoder to count real skill usage. */
export const readSkillUsage = async (
  sources: readonly SkillUsageSource[],
  startupCounts: readonly SkillStartupCount[] = [],
  now = Date.now(),
): Promise<SkillUsageReport> => {
  const seen = new Set<string>()
  const uniqueSources = sources.filter(({ agent, path }) => {
    const key = `${agent}\0${path}`
    if (!path || seen.has(key)) return false
    seen.add(key)
    return true
  })

  const hits = new Map<string, SkillUsageEntry>()
  const partial = new Set<AgentName>()
  const dated = await Promise.all(
    uniqueSources.map(async (source) => ({
      ...source,
      modified: await stat(source.path)
        .then((info) => info.mtimeMs)
        .catch(() => null),
    })),
  )
  const since = now - 7 * 24 * 60 * 60 * 1000
  const recent = dated.filter(({ modified }) => modified === null || modified >= since)
  recent.sort((a, b) => (b.modified ?? 0) - (a.modified ?? 0))
  for (const source of recent.slice(maxFiles)) partial.add(source.agent)
  const readAgents = new Set<AgentName>()

  for (const { agent, path } of recent.slice(0, maxFiles)) {
    const decoder = harnesses[agent].transcripts?.items
    if (!decoder) continue
    // oxlint-disable-next-line no-await-in-loop -- Bounded per-file read to respect memory limits.
    const { lines, partial: truncated } = await readBoundedLines(path)
    if (truncated) partial.add(agent)
    else readAgents.add(agent)
    for (const line of lines) {
      if (!line.trim()) continue
      const entries = decoder(line)
      if (entries.length === 0 && agent === "codex") {
        const injected = codexSkillFromContextLine(line)
        if (injected && injected.at === null) partial.add(agent)
        if (injected && injected.at !== null && injected.at >= since && injected.at <= now)
          recordHit(hits, agent, injected.skill, injected.at)
        continue
      }
      for (const entry of entries) {
        if (entry.kind !== "tool-call" || !entry.run) continue
        if (entry.at === null || !Number.isFinite(entry.at)) {
          partial.add(agent)
          continue
        }
        if (entry.at < since || entry.at > now) continue
        if (agent === "claude" && entry.run.title === "Used a skill" && entry.run.detail) {
          recordHit(hits, agent, entry.run.detail, entry.at)
          continue
        }
        if (
          (agent === "agy" || agent === "codex") &&
          (entry.run.kind === "read" || entry.run.kind === "run")
        ) {
          const skill = skillFromDetail(entry.run.detail)
          if (skill) recordHit(hits, agent, skill, entry.at)
        }
      }
    }
  }

  return {
    entries: [...hits.values()].toSorted(
      (a, b) => a.skill.localeCompare(b.skill) || a.agent.localeCompare(b.agent),
    ),
    startupCounts: startupCounts.filter(({ count }) => count > 0),
    partialAgents: [...partial],
    completeAgents: [...readAgents].filter((agent) => !partial.has(agent)),
  }
}
