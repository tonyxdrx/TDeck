import { describe, expect, it } from "vitest"

import { makeWalkGrid, nearestFree, gridBlocked, WALK_STEP } from "./walk-grid"
import { findWalkPath } from "./walk-path"

describe("walk grid and paths", () => {
  it("routes between the chef and poles and from poles to common rooms", () => {
    const grid = makeWalkGrid()
    const points = [
      { x: 13.2, y: 2.4 },
      { x: 1.75, y: 1.4 },
      { x: 19.15, y: 1.4 },
      { x: 21.55, y: 11.2 },
      { x: 9.2, y: 13.9 },
      { x: 10.3, y: 10.6 },
      { x: 17.4, y: 13 },
    ]
    for (const [a, b] of [
      [0, 1],
      [0, 2],
      [0, 3],
      [1, 4],
      [2, 4],
      [3, 4],
      [1, 5],
      [2, 5],
      [3, 5],
      [1, 6],
      [2, 6],
      [3, 6],
    ]) {
      const path = findWalkPath(grid, points[a!]!, points[b!]!)
      expect(path, `${a} -> ${b}`).not.toBeNull()
      for (const p of path ?? [])
        expect(gridBlocked(grid, Math.round(p.x / WALK_STEP), Math.round(p.y / WALK_STEP))).toBe(
          false,
        )
    }
  })
  it("breaks ties by y then x", () => {
    const grid = { width: 2, height: 2, blocked: new Uint8Array(4) }
    expect(nearestFree(grid, { x: 0.1, y: 0.1 })).toEqual({ x: 0, y: 0 })
  })
})
import type { BureauDesk } from "@novadeck/core/bureau"
import { bureauPlan } from "@novadeck/core/bureau-plan"

import { bureauData } from "./bureau-data"

it.each([13, 30])("routes expanded scene with %i agents", (count) => {
  const desks: BureauDesk[] = Array.from({ length: count }, (_, i) => ({
    terminalId: `t${i}`,
    handle: `@a${i}`,
    ai: i >= 9 ? "ollama-glm" : "claude",
    role: i === 0 ? "chef" : i < 3 ? "sous-chef" : "ouvrier",
    ledBy: i === 0 ? null : i < 3 ? "t0" : i % 2 ? "t1" : "t2",
    leads: i < 3 ? ["other"] : [],
    state: "working",
    bubble: "au travail",
  }))
  const { agents, opts } = bureauData(desks, bureauPlan(desks))
  const grid = makeWalkGrid(opts)
  const chef = agents.find((a) => a.slot === "plume")!
  for (const a of agents) {
    for (const p of [
      chef,
      { x: 9.2, y: 13.9 },
      { x: 10.3, y: 10.6 },
      { x: 17.4 + (opts.extraCols?.rech ?? 0) * 2.6, y: 13 },
    ]) {
      const path = findWalkPath(grid, a, p)
      expect(path, `${a.id} -> ${p.x},${p.y}`).not.toBeNull()
      for (let i = 1; i < path!.length; i++) {
        const from = path![i - 1]!,
          to = path![i]!
        const steps = Math.round(
          Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)) / WALK_STEP,
        )
        for (let step = 0; step <= steps; step++) {
          const x = Math.round((from.x + ((to.x - from.x) * step) / steps) / WALK_STEP)
          const y = Math.round((from.y + ((to.y - from.y) * step) / steps) / WALK_STEP)
          expect(gridBlocked(grid, x, y), `${a.id}: ${x},${y}`).toBe(false)
        }
      }
    }
  }
})
it("keeps door openings and walls distinct", () => {
  const grid = makeWalkGrid()
  for (const [x, y] of [
    [4.2, 6.6],
    [8.8, 5.2],
    [13.2, 6.4],
    [21, 6.6],
    [17.4, 14.4],
    [20.4, 12.8],
  ])
    expect(
      gridBlocked(grid, Math.round(x! / WALK_STEP), Math.round(y! / WALK_STEP)),
      `${x},${y}`,
    ).toBe(false)
  for (const [x, y] of [
    [2.8, 6.6],
    [8.8, 3],
    [11.4, 6.4],
    [19.8, 6.6],
    [16, 14.4],
    [20.4, 14.8],
  ])
    expect(
      gridBlocked(grid, Math.round(x! / WALK_STEP), Math.round(y! / WALK_STEP)),
      `${x},${y}`,
    ).toBe(true)
})
it("blocks every sampled wall cell outside each doorway", () => {
  const grid = makeWalkGrid()
  const segments = [
    { from: 0, to: 8.8, fixed: 6.6, axis: "x", doors: [[3.6, 5]] },
    { from: 0, to: 6.6, fixed: 8.8, axis: "y", doors: [[4.6, 5.8]] },
    { from: 10.6, to: 15.8, fixed: 6.4, axis: "x", doors: [[12.6, 13.8]] },
    { from: 17.6, to: 26, fixed: 6.6, axis: "x", doors: [[20.4, 21.8]] },
    { from: 15.2, to: 19.6, fixed: 14.4, axis: "x", doors: [[16.8, 18]] },
    { from: 10.4, to: 17.6, fixed: 20.4, axis: "y", doors: [[12.3, 13.3]] },
  ] as const
  for (const wall of segments)
    for (let n = Math.ceil(wall.from * 5 + 0.01); n < wall.to * 5; n++) {
      const value = n / 5
      if (wall.doors.some(([a, b]) => value >= a && value <= b)) continue
      const x = wall.axis === "x" ? value : wall.fixed
      const y = wall.axis === "x" ? wall.fixed : value
      expect(gridBlocked(grid, Math.round(x * 5), Math.round(y * 5)), `${x},${y}`).toBe(true)
    }
})
