import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import { describe, expect, it } from "vitest"

import {
  CREATURE_COLOR,
  CREATURE_PART,
  DECOR,
  LABEL,
  PAGE_BG,
  ROOM,
  STATE,
  THEME,
  UNUSED_PY,
  WALL_BAND,
} from "./palette"

const here = path.dirname(fileURLToPath(import.meta.url))
const sourceDir = path.resolve(here, "../../../../../../notes/maquettes-v3/source")

const collectPaletteValues = (obj: unknown, out: string[] = []): string[] => {
  if (typeof obj === "string") {
    if (obj.startsWith("#")) out.push(obj)
    return out
  }
  if (obj !== null && typeof obj === "object") {
    for (const v of Object.values(obj)) {
      collectPaletteValues(v, out)
    }
  }
  return out
}

// Couleurs absentes des .py mais imposées par PLAN-BUREAU-V3.md § LOT 2 point 2 :
// - #F7F8FA (PAGE_BG.light) : PLAN-BUREAU-V3.md ligne 114
// - #0E131A (PAGE_BG.dark)  : PLAN-BUREAU-V3.md ligne 114
const PLAN_ONLY_COLORS = new Set(["#F7F8FA", "#0E131A"])

describe("palette.ts vs sources Python", () => {
  it("matches all hex colors extracted from iso.py, genG.py, genF.py, creature.py and genA.bubble", () => {
    const pyFiles = ["iso.py", "genG.py", "genF.py", "creature.py"]
    const pySixDigit = new Set<string>()
    const pyAll = new Set<string>()

    for (const file of pyFiles) {
      // oxlint-disable-next-line novadeck/reach
      const content = fs.readFileSync(path.join(sourceDir, file), "utf8")
      for (const m of content.match(/#[0-9A-Fa-f]{6}\b/g) ?? []) {
        pySixDigit.add(m.toUpperCase())
        pyAll.add(m.toUpperCase())
      }
      for (const m of content.match(/#[0-9A-Fa-f]{3}\b/g) ?? []) {
        pyAll.add(m.toUpperCase())
      }
      for (const m of content.match(/#[0-9A-Fa-f]{8}\b/g) ?? []) {
        pyAll.add(m.toUpperCase())
      }
    }

    // genA.py : fonction bubble uniquement (lignes 2-6)
    // oxlint-disable-next-line novadeck/reach
    const genAContent = fs.readFileSync(path.join(sourceDir, "genA.py"), "utf8")
    const bubbleMatch = genAContent.match(/def bubble[\s\S]*?(?=\ndef )/)
    expect(bubbleMatch).not.toBeNull()
    for (const m of bubbleMatch![0].match(/#[0-9A-Fa-f]{3,8}\b/g) ?? []) {
      pyAll.add(m.toUpperCase())
    }

    const paletteValues = collectPaletteValues({
      PAGE_BG,
      THEME,
      STATE,
      CREATURE_COLOR,
      LABEL,
      ROOM,
      WALL_BAND,
      DECOR,
      CREATURE_PART,
      UNUSED_PY,
    })

    const paletteAll = new Set(paletteValues.map((c) => c.toUpperCase()))
    const paletteSixDigit = new Set(
      [...paletteAll].filter((c) => /^#[0-9A-F]{6}$/.test(c) && !PLAN_ONLY_COLORS.has(c)),
    )

    const missing = [...pyAll].filter((c) => !paletteAll.has(c))
    const extra = [...paletteAll].filter((c) => !pyAll.has(c) && !PLAN_ONLY_COLORS.has(c))

    expect(missing).toEqual([])
    expect(extra).toEqual([])
    expect(pySixDigit.size).toBe(163)
    expect(paletteSixDigit.size).toBe(163)

    // Log requis par MISSION-V3-LOT2.md
    console.info(
      `${pySixDigit.size} couleurs Python → ${paletteSixDigit.size} couleurs palette.ts (+ #fff, #00000018)`,
    )
  })
})
