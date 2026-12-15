import { mkdtemp, rm, utimes, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { readSkillUsage } from "./skills-usage.js"

describe("skill usage from transcripts", () => {
  it("detects skill calls and SKILL.md reads across Claude Code, Codex and Antigravity", async () => {
    const dir = await mkdtemp(join(tmpdir(), "novadeck-skill-usage-"))
    try {
      const claudeFile = join(dir, "claude.jsonl")
      const codexFile = join(dir, "codex.jsonl")
      const agyFile = join(dir, "agy.jsonl")

      const t1 = "2026-12-14T10:00:00.000Z"
      const t2 = "2026-12-14T10:05:00.000Z"
      const t3 = "2026-12-14T10:10:00.000Z"

      await writeFile(
        claudeFile,
        [
          JSON.stringify({
            type: "assistant",
            timestamp: t1,
            message: {
              content: [
                { type: "tool_use", id: "c1", name: "Skill", input: { skill: "ponytail" } },
              ],
            },
          }),
          JSON.stringify({
            type: "assistant",
            timestamp: t2,
            message: {
              content: [
                { type: "tool_use", id: "c2", name: "Skill", input: { skill: "ponytail" } },
              ],
            },
          }),
        ].join("\n"),
      )

      await writeFile(
        codexFile,
        [
          JSON.stringify({
            timestamp: t1,
            type: "response_item",
            payload: {
              type: "message",
              role: "user",
              content: [
                { type: "input_text", text: '<skill name="pdf">\nHow to read PDFs\n</skill>' },
              ],
            },
          }),
          JSON.stringify({
            timestamp: t2,
            type: "response_item",
            payload: {
              type: "function_call",
              call_id: "x1",
              name: "read_file",
              arguments: JSON.stringify({
                path: "/proj/.agents/skills/repartition-charge/SKILL.md",
              }),
            },
          }),
        ].join("\n"),
      )

      await writeFile(
        agyFile,
        JSON.stringify({
          source: "MODEL",
          type: "PLANNER_RESPONSE",
          created_at: t3,
          tool_calls: [
            {
              name: "view_file",
              args: {
                AbsolutePath: "C:\\proj\\.claude\\skills\\frontend-design\\SKILL.md",
              },
            },
          ],
        }),
      )

      const report = await readSkillUsage(
        [
          { agent: "claude", path: claudeFile },
          { agent: "codex", path: codexFile },
          { agent: "agy", path: agyFile },
        ],
        [{ agent: "agy", count: 3 }],
        Date.parse("2026-12-15T00:00:00.000Z"),
      )

      expect(report.entries).toEqual([
        {
          skill: "frontend-design",
          agent: "agy",
          count: 1,
          lastUsedAt: Date.parse(t3),
        },
        {
          skill: "pdf",
          agent: "codex",
          count: 1,
          lastUsedAt: Date.parse(t1),
        },
        {
          skill: "ponytail",
          agent: "claude",
          count: 2,
          lastUsedAt: Date.parse(t2),
        },
        {
          skill: "repartition-charge",
          agent: "codex",
          count: 1,
          lastUsedAt: Date.parse(t2),
        },
      ])
      expect(report.startupCounts).toEqual([{ agent: "agy", count: 3 }])
      expect(report.completeAgents.toSorted()).toEqual(["agy", "claude", "codex"])
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("ignores missing or unreadable transcript files without throwing", async () => {
    const report = await readSkillUsage([{ agent: "claude", path: "/does/not/exist.jsonl" }])
    expect(report).toEqual({
      entries: [],
      startupCounts: [],
      partialAgents: ["claude"],
      completeAgents: [],
    })
  })

  it("reads the end of large transcripts and excludes hits older than seven days", async () => {
    const dir = await mkdtemp(join(tmpdir(), "novadeck-skill-tail-"))
    try {
      const path = join(dir, "claude.jsonl")
      const hit = (timestamp: string, skill: string) =>
        JSON.stringify({
          type: "assistant",
          timestamp,
          message: { content: [{ type: "tool_use", id: skill, name: "Skill", input: { skill } }] },
        })
      await writeFile(
        path,
        `${" ".repeat(2 * 1024 * 1024)}\n${hit("2026-12-01T10:00:00Z", "old")}\n${hit("2026-12-14T10:00:00Z", "recent")}\n`,
      )
      const report = await readSkillUsage(
        [{ agent: "claude", path }],
        [],
        Date.parse("2026-12-15T00:00:00Z"),
      )
      expect(report.entries.map(({ skill }) => skill)).toEqual(["recent"])
      expect(report.partialAgents).toEqual(["claude"])
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("reads the 50 newest files first and marks skipped files as partial", async () => {
    const dir = await mkdtemp(join(tmpdir(), "novadeck-skill-sort-"))
    try {
      const sources = await Promise.all(
        Array.from({ length: 51 }, async (_, index) => {
          const path = join(dir, `${index}.jsonl`)
          await writeFile(
            path,
            JSON.stringify({
              type: "assistant",
              timestamp: "2026-12-14T10:00:00Z",
              message: {
                content: [
                  { type: "tool_use", id: `${index}`, name: "Skill", input: { skill: `${index}` } },
                ],
              },
            }),
          )
          await utimes(path, 1797200000 + index, 1797200000 + index)
          return { agent: "claude" as const, path }
        }),
      )
      const report = await readSkillUsage(sources, [], Date.parse("2026-12-15T00:00:00Z"))
      expect(report.entries).toHaveLength(50)
      expect(report.entries.some(({ skill }) => skill === "0")).toBe(false)
      expect(report.entries.some(({ skill }) => skill === "50")).toBe(true)
      expect(report.partialAgents).toEqual(["claude"])
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("excludes old files before applying the limit", async () => {
    const dir = await mkdtemp(join(tmpdir(), "novadeck-skill-old-"))
    try {
      const sources = await Promise.all(
        Array.from({ length: 51 }, async (_, index) => {
          const path = join(dir, `${index}.jsonl`)
          await writeFile(path, "")
          await utimes(path, 1, 1)
          return { agent: "claude" as const, path }
        }),
      )
      const report = await readSkillUsage(sources, [], Date.parse("2026-12-15T00:00:00Z"))
      expect(report.partialAgents).toEqual([])
      expect(report.completeAgents).toEqual([])
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
