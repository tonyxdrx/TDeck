import type { BureauDesk } from "@novadeck/core/bureau"
import { bureauPlan } from "@novadeck/core/bureau-plan"
import { describe, expect, it } from "vitest"

import { bureauData } from "./bureau-data"
import { agent } from "./creatures"
import type { BBox } from "./iso"
import { buildQG } from "./scene-qg"

const desksFor = (count: number): BureauDesk[] =>
  Array.from({ length: count }, (_, i) => ({
    terminalId: `t${i}`,
    handle: `@agent${i}`,
    ai: i >= 9 ? "ollama-glm" : "claude",
    role: i === 0 ? "chef" : i < 3 ? "sous-chef" : "ouvrier",
    ledBy: i === 0 ? null : i < 3 ? "t0" : i % 2 ? "t1" : "t2",
    leads: i < 3 ? ["other"] : [],
    state: "working",
    bubble: "au travail",
  }))
const overlap = (a: BBox, b: BBox) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]

describe("bureauData", () => {
  it.each([0, 1, 5, 6, 13])("places %i agents without collision with agents or walls", (count) => {
    const desks = desksFor(count)
    const { agents, opts } = bureauData(desks, bureauPlan(desks))
    const boxes: BBox[] = []
    const scene = buildQG(
      false,
      agents,
      (s, a) => {
        const before = s.items.length
        agent(s, a.x, a.y, a.name, a.model, a.state)
        boxes.push(s.items[before]!.bb!)
      },
      opts,
    )
    expect(boxes).toHaveLength(agents.length)
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) expect(overlap(boxes[i]!, boxes[j]!)).toBe(false)
    const walls = scene.items.flatMap(({ bb }) =>
      bb &&
      ((bb[2] - bb[0] <= 0.141 && bb[3] - bb[1] >= 0.8) ||
        (bb[3] - bb[1] <= 0.141 && bb[2] - bb[0] >= 0.8))
        ? [bb]
        : [],
    )
    for (const box of boxes) for (const wall of walls) expect(overlap(box, wall)).toBe(false)
  })
  it("reports overflow instead of losing agents silently", () => {
    const desks = desksFor(20)
    const { agents, opts } = bureauData(desks, bureauPlan(desks))
    expect(agents.length + opts.overflow.rech + opts.overflow.page + opts.overflow.oll).toBe(20)
    const markup = JSON.stringify(buildQG(false, agents, undefined, opts).over)
    expect(markup).toContain(`+${opts.overflow.oll}`)
  })

  it("omits default tasks and uses the real leaders and worker families on signs", () => {
    const desks = desksFor(6).map((desk, i): BureauDesk => ({
      ...desk,
      ai: ["codex", "claude", "agy", "ollama-glm", "ollama-glm", "deepseek"][i]!,
      state: ["working", "waiting", "idle", "done", "error", "working"][i] as BureauDesk["state"],
      bubble: ["au travail", "attend une réponse", "au repos", "fini", "bloqué", "Mission R1"][i]!,
    }))
    const { agents, opts } = bureauData(desks, bureauPlan(desks))
    expect(agents.filter((a) => a.task).map((a) => a.task)).toEqual(["Mission R1"])
    expect(opts.subtitles).toEqual({
      chef: "Codex",
      rech: "Claude",
      page: "Antigravity",
      oll: "GLM · DeepSeek",
    })
    const labels = JSON.stringify(buildQG(false, agents, undefined, opts).over)
    expect(labels).toContain("GLM · DeepSeek")
  })
})
