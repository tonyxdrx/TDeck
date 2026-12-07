import {
  Fragment,
  createElement,
  isValidElement,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react"

import type { QgOptions } from "./bureau-data"
import { agent } from "./creatures"
import { createIso, type Item } from "./iso"
import { DECOR, FONT_FAMILY, PAGE_BG } from "./palette"
import { type AgentRenderer, buildQG, DEMO_QG, type QgAgent } from "./scene-qg"
import { useWalkers, useWalkTriggers, type WalkingPosition } from "./useWalkers"
import { makeWalkGrid } from "./walk-grid"

import "./bureau-anim.css"

const renderLiveAgent: AgentRenderer = (s, a, dark) => {
  agent(s, a.x, a.y, a.name, a.model, a.state, {
    id: a.id,
    seat: a.state === "fini" ? false : a.seat,
    pose: a.state === "attend" ? "tilt" : a.state === "bloque" ? "headhand" : a.pose,
    dark,
    task: a.task,
    ldy: a.ldy,
  })
}

const defaultRenderer: AgentRenderer = (s, a, dark) => {
  agent(s, a.x, a.y, a.name, a.model, a.state, {
    seat: a.seat,
    pose: a.pose,
    dark,
    task: a.task,
    ldy: a.ldy,
  })
}

/** Reorder only items near a moving agent; preserve all other painter positions. */
export const sortNearby = (items: readonly Item[], moving: Item, x: number, y: number): Item[] => {
  const result = [...items]
  const indexes: number[] = []
  for (let i = 0; i < items.length; i++) {
    const item = items[i]!
    const b = item.bb
    if (
      item === moving ||
      (b && Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - y, 0, y - b[3])) < 2)
    )
      indexes.push(i)
  }
  const sorted = indexes
    .map((i) => items[i]!)
    .toSorted(
      (a, b) => (a === moving ? x + y - 0.05 : a.key) - (b === moving ? x + y - 0.05 : b.key),
    )
  indexes.forEach((index, i) => {
    result[index] = sorted[i]!
  })
  return result
}

export type BureauSvgProps = {
  dark?: boolean
  data?: readonly QgAgent[]
  renderAgent?: AgentRenderer
  opts?: QgOptions
  walking?: Readonly<Record<string, WalkingPosition>>
  walkerRef?: Ref<Pick<ReturnType<typeof useWalkers>, "startWalk">>
}

export const BureauSvg = ({
  dark = false,
  data = DEMO_QG,
  renderAgent,
  opts,
  walking,
  walkerRef,
}: BureauSvgProps) => {
  const svgRef = useRef<SVGSVGElement>(null)
  const [paused, setPaused] = useState(() => typeof document !== "undefined" && document.hidden)
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== "undefined" &&
      (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false),
  )
  const [cafeDelay, setCafeDelay] = useState<number | undefined>(() => {
    try {
      return window.sessionStorage.getItem("novadeck.demo.bureau.cafe") === "5s" ? 5000 : undefined
    } catch {
      return undefined
    }
  })
  useEffect(() => {
    const enableDemoCafe = () => setCafeDelay(5000)
    window.addEventListener("novadeck-demo-bureau-cafe", enableDemoCafe)
    return () => window.removeEventListener("novadeck-demo-bureau-cafe", enableDemoCafe)
  }, [])
  const grid = useMemo(() => makeWalkGrid(opts), [opts])
  const walkers = useWalkers(grid, paused, reduced)
  const triggerAgents = useMemo(
    () =>
      data.flatMap((a) => {
        const info = opts?.walkAgents?.[a.id]
        return info ? [{ ...a, ...info }] : []
      }),
    [data, opts],
  )
  useWalkTriggers(triggerAgents, walkers, paused, (opts?.extraCols?.rech ?? 0) * 2.6, cafeDelay)
  useImperativeHandle(walkerRef, () => ({ startWalk: walkers.startWalk }), [walkers.startWalk])
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)")
    const update = () => {
      setPaused(document.hidden || Boolean(svgRef.current?.closest('[data-paused="true"]')))
      setReduced(media?.matches ?? false)
    }
    update()
    const observer = new MutationObserver(update)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-paused"],
      subtree: true,
    })
    document.addEventListener("visibilitychange", update)
    media?.addEventListener("change", update)
    return () => {
      observer.disconnect()
      document.removeEventListener("visibilitychange", update)
      media?.removeEventListener("change", update)
    }
  }, [])
  const positions = walking ?? walkers.positions
  const prepared = useMemo(() => {
    const agents = new Map<string, { item: Item; label: ReactNode }>()
    const scene = buildQG(
      dark,
      data,
      (s, a, isDark) => {
        const itemIndex = s.items.length,
          labelIndex = s.over.length
        ;(renderAgent ?? (opts ? renderLiveAgent : defaultRenderer))(s, a, isDark)
        const item = s.items[itemIndex]
        if (item) agents.set(a.id, { item, label: s.over[labelIndex] })
      },
      opts,
    )
    const rendered = scene.render()
    const children = isValidElement<{ children: ReactNode[] }>(rendered)
      ? rendered.props.children
      : []
    const bySvg = new Map(scene.items.map((item) => [item.svg, item]))
    const keys = new Map<ReactNode, string>()
    scene.base.forEach((node, index) => keys.set(node, `base-${index}`))
    scene.items.forEach((item, index) => keys.set(item.svg, `item-${index}`))
    scene.over.forEach((node, index) => keys.set(node, `overlay-${index}`))
    for (const [id, entry] of agents) {
      keys.set(entry.item.svg, `agent-${id}`)
      keys.set(entry.label, `label-${id}`)
    }
    const order = children.flatMap((child) => {
      const item = bySvg.get(child)
      return item && item.bb && item.key >= 0 ? [item] : []
    })
    return { scene, agents, children, order, keys }
  }, [dark, data, renderAgent, opts])
  const cellKey = JSON.stringify(
    Object.entries(positions).map(([id, p]) => [id, Math.round(p.x * 5), Math.round(p.y * 5)]),
  )
  const ordered = useMemo(() => {
    let order = prepared.order
    for (const [id, x, y] of JSON.parse(cellKey) as [string, number, number][]) {
      const entry = prepared.agents.get(id)
      if (entry) order = sortNearby(order, entry.item, x / 5, y / 5)
    }
    return order
    // The key changes only when a walker enters another grid cell.
  }, [prepared, cellKey])
  const replacements = new Map<ReactNode, ReactNode>()
  for (const [id, position] of Object.entries(positions)) {
    const entry = prepared.agents.get(id),
      a = data.find((candidate) => candidate.id === id)
    if (!entry || !a) continue
    const temp = createIso()
    ;(renderAgent ?? (opts ? renderLiveAgent : defaultRenderer))(
      temp,
      { ...a, x: position.x, y: position.y, ...(!position.done && { seat: false }) },
      dark,
    )
    const [cx] = temp.P(position.x, position.y)
    const mirror = position.mirror ? `translate(${2 * cx} 0) scale(-1 1)` : ""
    replacements.set(
      entry.item.svg,
      createElement(
        "g",
        { opacity: position.opacity, transform: `translate(0 ${-position.bounce}) ${mirror}` },
        temp.items[0]?.svg,
      ),
    )
    replacements.set(entry.label, temp.over[0])
  }
  const orderedItems = new Map(prepared.order.map((item, index) => [item.svg, ordered[index]!.svg]))
  const content = prepared.children.map((child) => {
    const node = orderedItems.get(child) ?? child
    return createElement(
      Fragment,
      { key: prepared.keys.get(node) },
      replacements.has(node) ? replacements.get(node) : node,
    )
  })
  const extra = opts?.extraCols
  const width =
    (extra ? (extra.rech + extra.page + extra.oll) * 2.6 : 0) +
    (opts?.extraRooms ?? []).reduce((sum, room) => sum + 10.2 + room.extraCols * 2.6, 0)
  const bounds = opts?.labelBounds
  const minX = Math.min(0, bounds?.[0] ?? 0)
  const minY = Math.min(0, bounds?.[1] ?? 0)
  const maxX = Math.max(1280 + width * 24, bounds?.[2] ?? 0)
  const maxY = Math.max(700 + width * 12, bounds?.[3] ?? 0)

  return (
    <svg
      ref={svgRef}
      viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`}
      width="100%"
      height="100%"
      fontFamily={FONT_FAMILY}
      style={{ background: dark ? PAGE_BG.dark : PAGE_BG.light }}
      role="img"
      aria-label={`QG en L avec couloirs entre les bureaux et jardin, thème ${dark ? "sombre" : "clair"}`}
    >
      <defs>
        <radialGradient id="glow">
          <stop offset="0" stopColor={DECOR.frameGold} stopOpacity="0.55" />
          <stop offset="1" stopColor={DECOR.frameGold} stopOpacity="0" />
        </radialGradient>
      </defs>
      {content}
    </svg>
  )
}
