import { createIso, type BBox } from "./iso"
import type { QgAgent } from "./scene-qg"

type StateTime = { state: string; since: number }
export type Bubble = { agent: QgAgent; box: BBox }

export const bubbles = (
  agents: readonly QgAgent[],
  times: ReadonlyMap<string, StateTime>,
  now: number,
  bounds: BBox = [0, 0, 1280, 700],
): Bubble[] => {
  const priority = { bloque: 0, attend: 1, fini: 2 } as const
  const eligible = agents
    .filter((a) => {
      const time = times.get(a.id)
      return (
        (a.state === "bloque" || a.state === "attend" || a.state === "fini") &&
        (a.state !== "fini" || (time?.state === a.state && now - time.since < 4000))
      )
    })
    .toSorted(
      (a, b) =>
        priority[a.state as keyof typeof priority] - priority[b.state as keyof typeof priority] ||
        (times.get(a.id)?.since ?? now) - (times.get(b.id)?.since ?? now),
    )
    .slice(0, 3)
  const iso = createIso()
  const eligibleIds = new Set(eligible.map((a) => a.id))
  const occupied: BBox[] = agents.flatMap((a) => {
    const [x, y] = iso.P(a.x, a.y, a.seat === false ? 0 : 0.38)
    const cy = y - (a.seat === false ? 6 : 0) - 65 + (a.ldy ?? 0)
    const w = a.name.length * 7.4 + 36
    const name: BBox = [x - w / 2, cy - 11, x + w / 2, cy + 11]
    const tw = (a.task?.length ?? 0) * 5.9 + 16
    return a.task && !eligibleIds.has(a.id)
      ? [name, [x - tw / 2, cy - 36, x + tw / 2, cy - 17] as BBox]
      : [name]
  })
  const result: Bubble[] = []
  for (const agent of eligible) {
    const [x, y] = iso.P(agent.x, agent.y, agent.seat === false ? 0 : 0.38)
    const width = agent.state === "bloque" ? 160 : agent.state === "attend" ? 160 : 90
    const height = agent.state === "fini" ? 30 : 52
    const minX = bounds[0] + 2,
      minY = bounds[1] + 2
    const maxX = Math.max(minX, bounds[2] - width - 2),
      maxY = Math.max(minY, bounds[3] - height - 10)
    const left = Math.max(minX, Math.min(maxX, x - width / 2))
    const top = Math.max(minY, Math.min(maxY, y - 75 - height))
    let box: BBox | undefined
    const limit = Math.ceil(Math.max(bounds[2] - bounds[0], bounds[3] - bounds[1]) / 16)
    for (let ring = 0; ring <= limit && !box; ring++) {
      for (let dy = -ring; dy <= ring && !box; dy++)
        for (let dx = -ring; dx <= ring && !box; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue
          const px = left + dx * 16,
            py = top + dy * 16
          if (px < minX || px > maxX || py < minY || py > maxY) continue
          const candidate: BBox = [px, py, px + width, py + height]
          if (
            occupied.every(
              (b) =>
                candidate[0] > b[2] + 1 ||
                b[0] > candidate[2] + 1 ||
                candidate[1] > b[3] + 1 ||
                b[1] > candidate[3] + 1,
            )
          )
            box = candidate
        }
    }
    box ??= [left, top, left + width, top + height]
    occupied.push(box)
    result.push({ agent, box })
  }
  return result
}
