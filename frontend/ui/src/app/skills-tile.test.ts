import { describe, expect, it } from "vitest"

import { projectSkillPath } from "./skills-tile"

describe("skills paths", () => {
  it("only returns a path inside the project", () => {
    expect(projectSkillPath("/p", "/p/.claude/skills/a/SKILL.md")).toBe(".claude/skills/a/SKILL.md")
    expect(projectSkillPath("/p", "/personal/a/SKILL.md")).toBeUndefined()
    expect(projectSkillPath("C:\\Work", "c:\\work\\.agents\\skills\\a\\SKILL.md")).toBe(
      ".agents/skills/a/SKILL.md",
    )
  })
})
