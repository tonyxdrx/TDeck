import type { BureauDesk } from "@novadeck/core/bureau"
import { describe, expect, it } from "vitest"

import type { WorldLayout } from "./layout"
import { stepWalkers, type Walker } from "./walker"

const member = (
  id: string,
  state: BureauDesk["state"],
  ledBy: string | null = null,
): BureauDesk => ({
  terminalId: id,
  handle: id,
  ai: "claude",
  role: ledBy ? "ouvrier" : "chef",
  ledBy,
  leads: [],
  state,
  bubble: "",
})
const layout: WorldLayout = {
  width: 8,
  depth: 5,
  blocked: new Set(["3,1"]),
  furniture: [],
  zones: [],
  spots: new Map([
    [
      "lead",
      { desk: { x: 1, z: 1 }, salon: { x: 1, z: 3 }, cafe: { x: 2, z: 3 }, board: { x: 4, z: 2 } },
    ],
    [
      "worker",
      { desk: { x: 5, z: 1 }, salon: { x: 5, z: 3 }, cafe: { x: 6, z: 3 }, board: { x: 4, z: 3 } },
    ],
  ]),
}
const opts = { reducedMotion: false, speed: 1 }
const step = (
  walkers: readonly Walker[],
  desks: readonly BureauDesk[],
  now: number,
  dt = 0,
  reducedMotion = false,
) => stepWalkers(walkers, desks, layout, now, dt, { ...opts, reducedMotion })

describe("bureau walkers", () => {
  it("creates and removes agents and places them at their own desks", () => {
    const walkers = step([], [member("lead", "working")], 0)
    expect(walkers[0]).toMatchObject({ terminalId: "lead", x: 1, z: 1, pose: "type" })
    expect(step(walkers, [], 1)).toEqual([])
  })
  it("travels without jumping when the destination changes mid-step", () => {
    const idle = [member("lead", "idle")]
    let walkers = step([], idle, 0)
    walkers = step(walkers, idle, 100, 0.1)
    const before = walkers[0]!
    walkers = step(walkers, [member("lead", "working")], 200, 0)
    expect(walkers[0]!.x).toBe(before.x)
    expect(walkers[0]!.z).toBe(before.z)
    walkers = step(walkers, [member("lead", "working")], 300, 20)
    expect(walkers[0]).toMatchObject({ x: 1, z: 1, pose: "type" })
  })
  it("waits at the desk and celebrates for 2.5 seconds before resting", () => {
    let walkers = step([], [member("lead", "waiting")], 0)
    expect(walkers[0]!.pose).toBe("wait")
    walkers = step(walkers, [member("lead", "done")], 100)
    expect(walkers[0]!.pose).toBe("celebrate")
    expect(step(walkers, [member("lead", "done")], 2599)[0]!.pose).toBe("celebrate")
    walkers = step(walkers, [member("lead", "done")], 2600, 5)
    expect(walkers[0]!.place).toBe("salon")
    expect(walkers[0]!.pose).toBe("sit")
  })
  it("brings the worker and working leader together for four seconds", () => {
    let desks = [member("lead", "working"), member("worker", "idle", "lead")]
    let walkers = step([], desks, 0, 2)
    desks = [member("lead", "working"), member("worker", "working", "lead")]
    walkers = step(walkers, desks, 1000, 0)
    expect(walkers.map((walker) => walker.place)).toEqual(["board", "board"])
    walkers = step(walkers, desks, 4999, 3)
    expect(walkers.map((walker) => walker.place)).toEqual(["board", "board"])
    walkers = step(walkers, desks, 5000, 3)
    expect(walkers.map((walker) => walker.place)).toEqual(["desk", "desk"])
  })
  it("replans when the layout moves the same destination", () => {
    const desks = [member("lead", "working")]
    let walkers = step([], desks, 0)
    const moved: WorldLayout = {
      ...layout,
      spots: new Map([
        [
          "lead",
          {
            ...layout.spots.get("lead")!,
            desk: { x: 2, z: 1 },
          },
        ],
      ]),
    }
    walkers = stepWalkers(walkers, desks, moved, 100, 2, opts)
    expect(walkers[0]).toMatchObject({ x: 2, z: 1, pose: "type" })
  })
  it("places reduced-motion agents directly in fixed poses", () => {
    const walkers = step([], [member("lead", "idle")], 0, 0, true)
    expect(walkers[0]).toMatchObject({ x: 1, z: 3, path: [], pose: "sit" })
  })
})
