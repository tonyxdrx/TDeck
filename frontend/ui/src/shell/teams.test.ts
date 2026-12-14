import { describe, expect, it } from "vitest"

import { teamBrief, teamCommand, teamPresets } from "./teams"

describe("team presets", () => {
  it("builds a quoted claude command with an intact UTF-8 French brief for each preset", () => {
    expect(teamPresets.map((team) => team.id)).toEqual(["full", "code", "research", "workers"])
    for (const team of teamPresets) {
      const brief = teamBrief(team)
      expect(brief).toContain("Étape 1")
      expect(brief).toContain("Économise les quotas")
      expect(brief).not.toContain("Ã")
      const command = teamCommand(team)
      expect(command).toBe(`claude "${brief}"`)
    }
  })

  it("includes available AI profiles and the open_agent rule in the brief when profiles exist", () => {
    const preset = teamPresets.find((team) => team.id === "workers")!
    const profiles = [
      { id: "deepseek", name: "DeepSeek" },
      { id: "ollama-cloud", name: "Ollama Cloud" },
    ]
    const brief = teamBrief(preset, profiles)
    expect(brief).toContain("DeepSeek (profile deepseek), Ollama Cloud (profile ollama-cloud)")
    expect(brief).toContain("ouvre-les avec open_agent (agent claude, profile deepseek)")
    expect(brief).toContain("donne-leur le gros du code, les tests et les tâches répétitives")
    expect(brief).toContain("garde le plan et la relecture")
    expect(teamCommand(preset, profiles)).toBe(`claude "${brief}"`)
  })

  it("refuses a brief that cannot safely sit inside double quotes", () => {
    expect(() => teamCommand({ id: "full", teammates: 'un "agent"', quota: "aucun" })).toThrow(
      "can't go in quotes",
    )
    expect(() => teamCommand({ id: "full", teammates: "un $agent", quota: "aucun" })).toThrow(
      "can't go in quotes",
    )
    expect(() => teamCommand({ id: "full", teammates: "un\nagent", quota: "aucun" })).toThrow(
      "can't go in quotes",
    )
  })

  it("uses the selected harness and model without allowing shell metacharacters", () => {
    const team = teamPresets[0]!
    expect(teamCommand(team, [], { agent: "codex", model: "gpt-6.2-sol", profile: "" })).toBe(
      `codex --model gpt-6.2-sol "${teamBrief(team)}"`,
    )
    expect(teamCommand(team, [], { agent: "agy", model: "", profile: "" })).toBe(
      `agy -i "${teamBrief(team)}"`,
    )
    expect(() =>
      teamCommand(team, [], { agent: "claude", model: "$(whoami)", profile: "" }),
    ).toThrow("Modèle invalide")
  })
})
