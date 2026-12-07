import { readFileSync } from "node:fs"
import { resolve } from "node:path"

import { describe, expect, it } from "vitest"

const readCss = (file: string) =>
  readFileSync(resolve(process.cwd(), "src/bureau/iso", file), "utf8")
const bureau = readCss("bureau-anim.css")
const decor = readCss("decor-anim.css")

describe("couverture des animations CSS", () => {
  for (const [name, css] of [
    ["agents", bureau],
    ["décor", decor],
  ] as const) {
    it(`${name} : les animations continues utilisent des paliers, les ponctuelles restent fluides`, () => {
      const animations = [...css.matchAll(/\banimation:\s*([^;]+);/g)]
        .map((match) => match[1]!)
        .filter((value) => value !== "none")
      expect(animations.filter((value) => /\binfinite\b/.test(value)).length).toBeGreaterThan(0)
      for (const animation of animations) {
        expect(/steps\(\s*\d+\s*,\s*(?:jump-none|end)\s*\)/.test(animation)).toBe(
          /\binfinite\b/.test(animation),
        )
        expect(animation).not.toMatch(/steps\(\s*1\s*,\s*jump-none\s*\)/)
      }
    })
    it(`${name} : chaque animation est mise en pause et neutralisée en mouvement réduit`, () => {
      const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"))
      const pause = [...css.matchAll(/([^{}]+)\{\s*animation-play-state:\s*paused\s*;/g)]
        .flatMap((match) => match[1]!.split(","))
        .map((selector) => selector.trim())
      const disabled = [...reduced.matchAll(/([^{}]+)\{\s*animation:\s*none\s*;/g)]
        .flatMap((match) => match[1]!.split(","))
        .map((selector) => selector.trim())
      const rules = [
        ...css
          .slice(0, css.indexOf("@media (prefers-reduced-motion: reduce)"))
          .replace(/\/\*[\s\S]*?\*\//g, "")
          .matchAll(/([^{}]+)\{([^{}]*)\}/g),
      ].flatMap((rule) => {
        const animation = rule[2]!.match(/(?:^|;)\s*animation:\s*([\w-]+)/)
        return animation ? [{ selectors: rule[1]!, name: animation[1]! }] : []
      })
      expect(rules.length).toBeGreaterThan(0)
      const used = new Set<string>()
      for (const rule of rules) {
        used.add(rule.name)
        for (const selector of rule.selectors.split(",").map((value) => value.trim())) {
          const target = selector.split(/\s+/).at(-1)!
          const base = target.replace(/\.cr-arm-(left|right)$/, ".cr-arm")
          expect(pause).toContain(`[data-paused="true"] ${base}`)
          expect(
            disabled.some((entry) => entry === selector.replace(target, base) || entry === base),
          ).toBe(true)
        }
      }
      expect(
        [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((match) => match[1]).toSorted(),
      ).toEqual([...used].toSorted())
    })
  }
})
