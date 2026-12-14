// @vitest-environment jsdom
import { render } from "@novadeck/test-kit/render"
import { createElement } from "react"

import { describe, expect, it } from "../test"
import { projectSkillPath } from "./skills-tile"
import { SkillsTile } from "./SkillsTile"

describe("skills paths", () => {
  it("only returns a path inside the project", () => {
    expect(projectSkillPath("/p", "/p/.claude/skills/a/SKILL.md")).toBe(".claude/skills/a/SKILL.md")
    expect(projectSkillPath("/p", "/personal/a/SKILL.md")).toBeUndefined()
    expect(projectSkillPath("C:\\Work", "c:\\work\\.agents\\skills\\a\\SKILL.md")).toBe(
      ".agents/skills/a/SKILL.md",
    )
  })
})

describe("SkillsTile", () => {
  it("shows per-agent counts, dates, startup count and unknown only when no trace exists", () => {
    const t = Date.UTC(2026, 11, 14, 10, 0, 0)
    render(
      createElement(SkillsTile, {
        skills: [
          { name: "ponytail", description: "Compact", theme: "core", path: "/p/ponytail/SKILL.md" },
          { name: "unused", description: null, theme: null, path: "/p/unused/SKILL.md" },
        ],
        usage: {
          entries: [{ skill: "ponytail", agent: "claude", count: 2, lastUsedAt: t }],
          startupCounts: [{ agent: "agy", count: 4 }],
        },
        open: () => {},
      }),
    )
    expect(document.body.textContent).toContain(
      "Antigravity : + 4 skills chargées au démarrage (noms non fournis)",
    )
    expect(document.body.textContent).toContain("Claude : 2 (14/12/2026 11:00)")
    expect(document.body.textContent).toContain("Codex : inconnu")
    expect(document.body.textContent).toContain("Antigravity : 0")
    expect(document.body.textContent).toContain("Skills jamais utilisées : unused")
  })
})
