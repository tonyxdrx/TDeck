import type { BureauState } from "@novadeck/core/bureau"
import { isValidElement } from "react"
import { describe, expect, it } from "vitest"

import { AgentSprite, spriteAiOf } from "./sprites"
import type { SpriteAiKind } from "./sprites"

const aiCases: ReadonlyArray<readonly [string, SpriteAiKind]> = [
  ["claude", "claude"],
  ["Claude", "claude"],
  ["CLAUDE", "claude"],
  ["codex", "codex"],
  ["CODEX", "codex"],
  ["agy", "agy"],
  ["antigravity", "agy"],
  ["Antigravity", "agy"],
  ["AGY", "agy"],
  ["deepseek", "deepseek"],
  ["DeepSeek", "deepseek"],
  ["ollama-kimi", "ollama-kimi"],
  ["kimi", "ollama-kimi"],
  ["Kimi", "ollama-kimi"],
  ["ollama-glm", "ollama-glm"],
  ["glm", "ollama-glm"],
  ["GLM", "ollama-glm"],
  ["", "default"],
  ["inconnu", "default"],
  ["  ", "default"],
]

describe("spriteAiOf", () => {
  it.each(aiCases)("reconnaît %j comme %j", (ai, kind) => {
    expect(spriteAiOf(ai)).toBe(kind)
  })
})

const kinds: readonly SpriteAiKind[] = [
  "claude",
  "codex",
  "agy",
  "deepseek",
  "ollama-kimi",
  "ollama-glm",
  "default",
]

const states: readonly BureauState[] = ["working", "waiting", "idle", "done", "error"]

describe("AgentSprite", () => {
  for (const ai of kinds) {
    for (const state of states) {
      it(`rend un <svg> valide (${ai} / ${state})`, () => {
        const el = AgentSprite({ ai, state })
        expect(isValidElement(el)).toBe(true)
        expect(el.type).toBe("svg")
        expect(el.props.className).toBe("bureau-sprite")
      })
    }
  }
})
