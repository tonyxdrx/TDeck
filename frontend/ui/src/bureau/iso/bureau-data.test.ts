import type { BureauDesk } from "@novadeck/core/bureau"
import { bureauPlan } from "@novadeck/core/bureau-plan"
import { isValidElement } from "react"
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
const touch = (a: BBox, b: BBox) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3]
const labelRects = (node: unknown): BBox[] => {
  if (Array.isArray(node)) return node.flatMap(labelRects)
  if (
    !isValidElement<{
      children?: unknown
      x?: number
      y?: number
      width?: number
      height?: number
    }>(node)
  )
    return []
  const { x, y, width, height, children } = node.props
  if (
    node.type === "rect" &&
    x !== undefined &&
    y !== undefined &&
    width !== undefined &&
    height !== undefined
  )
    return [[x, y, x + width, y + height]]
  return labelRects(children)
}

describe("bureauData", () => {
  it.each([0, 1, 5, 6, 13, 30])(
    "places %i agents without collision with agents or walls",
    (count) => {
      const desks = desksFor(count)
      const { agents, opts } = bureauData(desks, bureauPlan(desks))
      const boxes: BBox[] = []
      const labels: BBox[][] = []
      expect(agents).toHaveLength(count)
      const scene = buildQG(
        false,
        agents,
        (s, a) => {
          const before = s.items.length
          agent(s, a.x, a.y, a.name, a.model, a.state, { ldy: a.ldy, task: a.task })
          boxes.push(s.items[before]!.bb!)
          labels.push(labelRects(s.over.at(-1)))
        },
        opts,
      )
      expect(boxes).toHaveLength(agents.length)
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) expect(overlap(boxes[i]!, boxes[j]!)).toBe(false)
      for (let i = 0; i < labels.length; i++)
        for (let j = i + 1; j < labels.length; j++)
          for (const a of labels[i]!) for (const b of labels[j]!) expect(touch(a, b)).toBe(false)
      const signs = scene.over.slice(-7).flatMap(labelRects)
      for (const group of labels)
        for (const a of group) for (const sign of signs) expect(touch(a, sign)).toBe(false)
      const walls = scene.items.flatMap(({ bb }) =>
        bb &&
        ((bb[2] - bb[0] <= 0.141 && bb[3] - bb[1] >= 0.8) ||
          (bb[3] - bb[1] <= 0.141 && bb[2] - bb[0] >= 0.8))
          ? [bb]
          : [],
      )
      for (const box of boxes) for (const wall of walls) expect(overlap(box, wall)).toBe(false)
      const furniture = scene.items.flatMap(({ bb }) => {
        if (!bb) return []
        const w = bb[2] - bb[0]
        const d = bb[3] - bb[1]
        return w > 0.141 && d > 0.141 ? [bb] : []
      })
      for (const box of furniture) for (const wall of walls) expect(overlap(box, wall)).toBe(false)
      const e = opts.extraCols!
      const rech = e.rech * 2.6
      const page = e.page * 2.6
      const roomsWidth = (opts.extraRooms ?? []).reduce((n, r) => n + 10.2 + r.extraCols * 2.6, 0)
      const floors: BBox[] = [
        [0, 0, 8.8 + rech, 6.6],
        [10.6 + rech, 1.6, 15.8 + rech, 6.4],
        [17.6 + rech, 0, 26 + rech + page, 6.6],
        [6.8, 10.4, 14.2, 16.8],
        [15.2 + rech, 10.4, 19.6 + rech, 14.4],
        [20.4 + rech + page + roomsWidth, 10.4, 26 + rech + page + roomsWidth + e.oll * 2.6, 17.6],
        ...(opts.extraRooms ?? []).map((r): BBox => [r.x, 0, r.x + 8.4 + r.extraCols * 2.6, 6.6]),
      ]
      for (let i = 0; i < floors.length; i++) {
        const [x1, y1, x2, y2] = floors[i]!
        const points = scene.pts([
          scene.P(x1, y1),
          scene.P(x2, y1),
          scene.P(x2, y2),
          scene.P(x1, y2),
        ])
        expect(
          scene.base.some(
            (item) => isValidElement<{ points?: string }>(item) && item.props.points === points,
          ),
        ).toBe(true)
        for (let j = i + 1; j < floors.length; j++)
          expect(overlap(floors[i]!, floors[j]!)).toBe(false)
      }
    },
  )
  it("places overflow in additional columns", () => {
    const desks = desksFor(20)
    const { agents, opts } = bureauData(desks, bureauPlan(desks))
    expect(agents).toHaveLength(20)
    const markup = JSON.stringify(buildQG(false, agents, undefined, opts).over)
    expect(markup).not.toContain("PÔLE OLLAMA +")
  })

  it("creates a separate room for a third leader and its workers", () => {
    const desks = desksFor(8).map((desk, i): BureauDesk =>
      i === 3
        ? { ...desk, role: "sous-chef", ledBy: "t0", leads: ["t7"] }
        : i === 7
          ? { ...desk, ledBy: "t3" }
          : desk,
    )
    const { agents, opts } = bureauData(desks, bureauPlan(desks))
    expect(opts.extraRooms).toHaveLength(1)
    expect(agents.find((a) => a.id === "t3")?.slot).toBe("extra-room-0-0")
    expect(agents.find((a) => a.id === "t7")?.slot).toBe("extra-room-0-1")
    const drawn: string[] = []
    buildQG(false, agents, (_s, a) => drawn.push(a.id), opts)
    expect(drawn.toSorted()).toEqual(agents.map((a) => a.id).toSorted())
  })

  it("cycles room colors for seven sub-leaders", () => {
    const desks = desksFor(8).map((desk, i): BureauDesk =>
      i === 0 ? desk : { ...desk, role: "sous-chef", ledBy: "t0", leads: [`worker${i}`] },
    )
    const { agents, opts } = bureauData(desks, bureauPlan(desks))
    expect(agents).toHaveLength(8)
    expect(opts.extraRooms?.map((r) => r.color)).toEqual(["rech", "page", "reun", "cafe", "oll"])
    const scene = buildQG(false, agents, undefined, opts)
    const bbs = scene.items.flatMap(({ bb }) => (bb ? [bb] : []))
    const walls = bbs.filter(
      (b) =>
        (b[2] - b[0] <= 0.141 && b[3] - b[1] >= 0.8) ||
        (b[3] - b[1] <= 0.141 && b[2] - b[0] >= 0.8),
    )
    const furniture = bbs.filter((b) => b[2] - b[0] > 0.141 && b[3] - b[1] > 0.141)
    for (const box of furniture) for (const wall of walls) expect(overlap(box, wall)).toBe(false)
    const more = [...desks, { ...desks[7]!, terminalId: "t8", handle: "@agent8" }]
    expect(bureauData(more, bureauPlan(more)).opts.extraRooms?.map((r) => r.color)).toEqual([
      "rech",
      "page",
      "reun",
      "cafe",
      "oll",
      "rech",
    ])
  })

  it("keeps long task badges and names apart", () => {
    const desks = desksFor(30).map((desk, i) => ({
      ...desk,
      handle: `@long-agent-${i}`,
      bubble: `Mission détaillée ${i} avec texte prolongé`,
    }))
    const { agents, opts } = bureauData(desks, bureauPlan(desks))
    const labels: BBox[][] = []
    buildQG(
      false,
      agents,
      (s, a) => {
        agent(s, a.x, a.y, a.name, a.model, a.state, { ldy: a.ldy, task: a.task })
        labels.push(labelRects(s.over.at(-1)))
      },
      opts,
    )
    expect(labels).toHaveLength(30)
    for (let i = 0; i < labels.length; i++)
      for (let j = i + 1; j < labels.length; j++)
        for (const a of labels[i]!) for (const b of labels[j]!) expect(touch(a, b)).toBe(false)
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
