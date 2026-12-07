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

import { AgentCard } from "./AgentCard"
import { bubbles } from "./bubbles"
import type { QgOptions } from "./bureau-data"
import { agent } from "./creatures"
import { createIso, type Item } from "./iso"
import { DECOR, FONT_FAMILY, LABEL, PAGE_BG, STATE } from "./palette"
import { type AgentRenderer, buildQG, DEMO_QG, type QgAgent, roomFrames } from "./scene-qg"
import { useWalkers, useWalkTriggers, type Walkers, type WalkingPosition } from "./useWalkers"
import { makeWalkGrid } from "./walk-grid"
import { easeInOutCubic, outsideWalls, roomViewBox, scaleViewBox, type ViewBox } from "./zoom"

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
  walkerRef?: Ref<Pick<Walkers, "startWalk">>
  selectedRoom?: string | null
  onSelectRoom?: (id: string | null) => void
  zoomRef?: Ref<BureauZoomHandle>
  onSelectTerminal?: (id: string) => void
  stateTimes?: ReadonlyMap<string, { state: string; since: number }>
}

export type BureauZoomHandle = { scale: (factor: number) => void; reset: () => void }

export const BureauSvg = ({
  dark = false,
  data = DEMO_QG,
  renderAgent,
  opts,
  walking,
  walkerRef,
  selectedRoom,
  onSelectRoom,
  zoomRef,
  onSelectTerminal,
  stateTimes,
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
  useWalkTriggers(
    triggerAgents,
    walkers,
    paused,
    (opts?.extraCols?.rech ?? 0) * 2.6,
    cafeDelay,
    reduced,
  )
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
  const [clock, setClock] = useState(Date.now)
  const [hovered, setHovered] = useState<string | null>(null)
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stopHover = () => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current)
    setHovered(null)
  }
  useEffect(() => {
    if (!stateTimes) return
    const now = Math.max(Date.now(), clock)
    const deadlines = [...stateTimes.values()]
      .filter((entry) => entry.state === "fini" && entry.since + 4000 > now)
      .map((entry) => entry.since + 4000)
    if (!deadlines.length) return
    const timer = window.setTimeout(
      () => setClock(Date.now()),
      Math.max(0, Math.min(...deadlines) - now),
    )
    return () => window.clearTimeout(timer)
  }, [stateTimes, clock])
  useEffect(() => {
    if (!hovered) return
    const timer = window.setInterval(() => setClock(Date.now()), 60000)
    return () => window.clearInterval(timer)
  }, [hovered])
  useEffect(
    () => () => {
      if (hoverTimer.current) clearTimeout(hoverTimer.current)
    },
    [],
  )
  const liveAgents = data.map((a) => ({
    ...a,
    ...(positions[a.id] ? { x: positions[a.id]!.x, y: positions[a.id]!.y } : {}),
  }))
  const bubbleIds = useMemo(
    () => new Set(stateTimes ? bubbles(data, stateTimes, clock).map((b) => b.agent.id) : []),
    [data, stateTimes, clock],
  )
  const prepared = useMemo(() => {
    const agents = new Map<string, { item: Item; label: ReactNode }>()
    const scene = buildQG(
      dark,
      data,
      (s, a, isDark) => {
        const itemIndex = s.items.length,
          labelIndex = s.over.length
        ;(renderAgent ?? (opts ? renderLiveAgent : defaultRenderer))(
          s,
          bubbleIds.has(a.id) ? { ...a, task: "" } : a,
          isDark,
        )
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
  }, [dark, data, renderAgent, opts, bubbleIds])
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
      {
        ...a,
        x: position.x,
        y: position.y,
        ...(bubbleIds.has(a.id) && { task: "" }),
        ...(!position.done && { seat: false }),
      },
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
    const nodeRoom = isValidElement<{ "data-room"?: string }>(node)
      ? node.props["data-room"]
      : undefined
    if (!onSelectRoom)
      return createElement(
        Fragment,
        { key: prepared.keys.get(node) },
        replacements.has(node) ? replacements.get(node) : node,
      )
    return createElement(
      "g",
      {
        key: prepared.keys.get(node),
        "data-zoom-room": nodeRoom ?? "outside",
        opacity: selectedRoom && nodeRoom !== selectedRoom ? 0 : 1,
        style: { transition: reduced ? undefined : "opacity 450ms ease-in-out" },
      },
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
  const fullBox: ViewBox = [minX, minY, maxX - minX, maxY - minY]
  const room = roomFrames(opts).find((r) => r.id === selectedRoom)
  const targetBox = room ? roomViewBox(room, data) : fullBox
  const targetKey = targetBox.join(" ")
  const [viewBox, setViewBox] = useState<ViewBox>(fullBox)
  const visibleBubbles = stateTimes
    ? bubbles(liveAgents, stateTimes, clock, [
        viewBox[0],
        viewBox[1],
        viewBox[0] + viewBox[2],
        viewBox[1] + viewBox[3],
      ])
    : []
  const [lastTarget, setLastTarget] = useState(targetKey)
  if (reduced && lastTarget !== targetKey) {
    setLastTarget(targetKey)
    setViewBox(targetBox)
  }
  const current = useRef(viewBox)
  const pointers = useRef(new Map<number, [number, number]>())
  const gesture = useRef<{ x: number; y: number; distance: number } | null>(null)
  useEffect(() => {
    const target = targetKey.split(" ").map(Number) as ViewBox
    const start = current.current
    if (reduced) {
      current.current = target
      return
    }
    if (paused) return
    let frame = 0
    let started: number | undefined
    const step = (time: number) => {
      started ??= time
      const progress = Math.min(1, (time - started) / 450)
      const t = easeInOutCubic(progress)
      const next =
        progress === 1
          ? target
          : (start.map((value, i) => value + (target[i]! - value) * t) as ViewBox)
      current.current = next
      setViewBox(next)
      if (progress < 1) frame = requestAnimationFrame(step)
    }
    if (start.some((v, i) => v !== target[i])) frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [targetKey, reduced, paused])
  const setBox = (box: ViewBox) => {
    current.current = box
    setViewBox(box)
  }
  useImperativeHandle(zoomRef, () => ({
    scale: (factor) => {
      const box = current.current
      setBox(scaleViewBox(box, targetBox, factor, box[0] + box[2] / 2, box[1] + box[3] / 2))
    },
    reset: () => setBox(targetBox),
  }))
  const point = (clientX: number, clientY: number): [number, number] => {
    const rect = svgRef.current!.getBoundingClientRect()
    return [
      viewBox[0] + ((clientX - rect.left) / rect.width) * viewBox[2],
      viewBox[1] + ((clientY - rect.top) / rect.height) * viewBox[3],
    ]
  }

  return (
    <svg
      ref={svgRef}
      viewBox={viewBox.join(" ")}
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid meet"
      fontFamily={FONT_FAMILY}
      role={onSelectTerminal ? "group" : "img"}
      aria-label={`QG en L avec couloirs entre les bureaux et jardin, thème ${dark ? "sombre" : "clair"}`}
      onClick={() => {
        if (selectedRoom) onSelectRoom?.(null)
      }}
      onDoubleClick={() => {
        if (room) setBox(roomViewBox(room, data))
      }}
      onWheel={(event) => {
        if (!room) return
        event.preventDefault()
        const [x, y] = point(event.clientX, event.clientY)
        setBox(
          scaleViewBox(
            current.current,
            roomViewBox(room, data),
            Math.exp(-event.deltaY * 0.002),
            x,
            y,
          ),
        )
      }}
      onPointerDown={(event) => {
        if (!room) return
        event.currentTarget.setPointerCapture(event.pointerId)
        pointers.current.set(event.pointerId, [event.clientX, event.clientY])
        const p = [...pointers.current.values()]
        gesture.current = {
          x: event.clientX,
          y: event.clientY,
          distance: p.length > 1 ? Math.hypot(p[0]![0] - p[1]![0], p[0]![1] - p[1]![1]) : 0,
        }
      }}
      onPointerMove={(event) => {
        if (!room || !pointers.current.has(event.pointerId) || !gesture.current) return
        pointers.current.set(event.pointerId, [event.clientX, event.clientY])
        const p = [...pointers.current.values()]
        if (p.length > 1) {
          const distance = Math.hypot(p[0]![0] - p[1]![0], p[0]![1] - p[1]![1])
          const [x, y] = point((p[0]![0] + p[1]![0]) / 2, (p[0]![1] + p[1]![1]) / 2)
          if (gesture.current.distance)
            setBox(
              scaleViewBox(
                current.current,
                roomViewBox(room, data),
                distance / gesture.current.distance,
                x,
                y,
              ),
            )
          gesture.current.distance = distance
        } else {
          const rect = event.currentTarget.getBoundingClientRect()
          const box = current.current
          setBox([
            box[0] - ((event.clientX - gesture.current.x) * box[2]) / rect.width,
            box[1] - ((event.clientY - gesture.current.y) * box[3]) / rect.height,
            box[2],
            box[3],
          ])
        }
        gesture.current.x = event.clientX
        gesture.current.y = event.clientY
      }}
      onPointerUp={(event) => {
        pointers.current.delete(event.pointerId)
        gesture.current = null
      }}
      onPointerCancel={(event) => {
        pointers.current.delete(event.pointerId)
        gesture.current = null
      }}
      style={{
        background: dark ? PAGE_BG.dark : room ? LABEL.light.bg : PAGE_BG.light,
        touchAction: room ? "none" : undefined,
      }}
    >
      <defs>
        <radialGradient id="glow">
          <stop offset="0" stopColor={DECOR.frameGold} stopOpacity="0.55" />
          <stop offset="1" stopColor={DECOR.frameGold} stopOpacity="0" />
        </radialGradient>
      </defs>
      {room && <g aria-hidden="true">{outsideWalls(room, dark)}</g>}
      {content}
      {onSelectRoom &&
        roomFrames(opts).map((r) => {
          const iso = createIso()
          const points = iso.pts([
            iso.P(r.x, r.y),
            iso.P(r.x + r.w, r.y),
            iso.P(r.x + r.w, r.y + r.d),
            iso.P(r.x, r.y + r.d),
          ])
          const sign =
            r.id === "rech"
              ? ([
                  2 + (r.w - 8.8) / 2,
                  6.1,
                  "PÔLE RECHERCHE",
                  opts?.subtitles.rech ?? "Antigravity",
                ] as const)
              : r.id === "chef"
                ? ([r.x + 2.6, 6.1, "BUREAU DU CHEF", opts?.subtitles.chef ?? "Claude"] as const)
                : r.id === "page"
                  ? ([r.x + r.w - 1.4, 6.1, "PÔLE PAGE", opts?.subtitles.page ?? "Codex"] as const)
                  : r.id === "oll"
                    ? ([
                        r.x + 2.8 + (r.w - 5.6),
                        17.2,
                        "PÔLE OLLAMA",
                        opts?.subtitles.oll ?? "Kimi · GLM · MiniMax · DeepSeek",
                      ] as const)
                    : r.id === "cafe"
                      ? ([10.4, 16.6, "CAFÉ · SALON", ""] as const)
                      : r.id === "reun"
                        ? ([r.x + 2.2, 14.2, "RÉUNION", ""] as const)
                        : ([
                            r.x + r.w - 1.4,
                            6.1,
                            "PÔLE",
                            opts?.extraRooms?.[Number(r.id.slice(6))]?.subtitle ?? "",
                          ] as const)
          const [sx, sy] = iso.P(sign[0], sign[1])
          const signWidth = sign[2].length * 7.6 + 28 + (sign[3] ? sign[3].length * 6.2 + 10 : 0)
          return (
            <g key={r.id}>
              <polygon
                points={points}
                fill="transparent"
                stroke="transparent"
                strokeWidth={2}
                tabIndex={0}
                role="button"
                aria-label={r.name}
                onMouseEnter={(e) => {
                  e.currentTarget.setAttribute("stroke", r.color)
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.setAttribute("stroke", "transparent")
                }}
                onFocus={(e) => {
                  e.currentTarget.setAttribute("stroke", r.color)
                }}
                onBlur={(e) => {
                  e.currentTarget.setAttribute("stroke", "transparent")
                }}
                onClick={(e) => {
                  e.stopPropagation()
                  if (selectedRoom !== r.id) onSelectRoom(r.id)
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    onSelectRoom(r.id)
                  }
                }}
              />
              <rect
                x={sx - signWidth / 2}
                y={sy - 13}
                width={signWidth}
                height={26}
                fill="transparent"
                aria-hidden="true"
                data-room-sign={r.id}
                onClick={(e) => {
                  e.stopPropagation()
                  if (selectedRoom !== r.id) onSelectRoom(r.id)
                }}
              />
            </g>
          )
        })}
      {onSelectTerminal &&
        liveAgents.map((a) => {
          const [x, y] = createIso().P(a.x, a.y, a.seat === false ? 0 : 0.38)
          const visible = !selectedRoom || opts?.walkAgents?.[a.id]?.pool === selectedRoom
          if (!visible) return null
          const start = () => {
            if (hoverTimer.current) clearTimeout(hoverTimer.current)
            hoverTimer.current = setTimeout(() => setHovered(a.id), 150)
          }
          return (
            <g key={`hit-${a.id}`}>
              <rect
                x={x - 20}
                y={y - 65}
                width={40}
                height={65}
                fill="transparent"
                role="button"
                tabIndex={0}
                aria-label={`${a.name}, ${STATE[a.state].label}${a.task ? `, ${a.task}` : ""}`}
                aria-describedby={hovered === a.id ? `bureau-card-${a.id}` : undefined}
                onMouseEnter={start}
                onMouseLeave={stopHover}
                onFocus={start}
                onBlur={stopHover}
                onClick={(event) => {
                  event.stopPropagation()
                  onSelectTerminal(a.id)
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault()
                    event.stopPropagation()
                    onSelectTerminal(a.id)
                  }
                }}
              />
            </g>
          )
        })}
      {onSelectTerminal &&
        visibleBubbles
          .filter(
            ({ agent: a }) => !selectedRoom || opts?.walkAgents?.[a.id]?.pool === selectedRoom,
          )
          .map(({ agent: a, box }) => {
            const colors = dark ? LABEL.dark : LABEL.light
            const bubbleWidth = box[2] - box[0],
              height = box[3] - box[1]
            const [headX, headY] = createIso().P(a.x, a.y, a.seat === false ? 0 : 0.38)
            const anchorX = box[0] + bubbleWidth / 2
            return (
              <g key={`bubble-${a.id}`} data-bubble-agent={a.id}>
                <path
                  data-bubble-leader
                  d={`M${anchorX} ${box[3]} L${headX} ${headY - 35}`}
                  stroke={STATE[a.state].color}
                  strokeWidth={1.6}
                  fill="none"
                />
                <path
                  d={`M${anchorX - 6} ${box[3] - 1} L${anchorX} ${box[3] + 7} L${anchorX + 6} ${box[3] - 1} Z`}
                  fill={colors.bg}
                  stroke={STATE[a.state].color}
                  strokeWidth={1.6}
                />
                <rect
                  x={box[0]}
                  y={box[1]}
                  width={bubbleWidth}
                  height={height}
                  rx={10}
                  fill={colors.bg}
                  stroke={STATE[a.state].color}
                  strokeWidth={1.6}
                />
                <text
                  x={box[0] + bubbleWidth / 2}
                  y={box[1] + 17}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={700}
                  fill={colors.fg}
                >
                  {a.state === "bloque"
                    ? "Je suis bloqué"
                    : a.state === "attend"
                      ? "J'attends ta réponse"
                      : "Terminé ✓"}
                </text>
                {a.state !== "fini" && (
                  <foreignObject x={box[0] + 4} y={box[1] + 22} width={bubbleWidth - 8} height={27}>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation()
                        onSelectTerminal(a.id)
                      }}
                      style={{
                        width: "100%",
                        cursor: "pointer",
                        background: STATE[a.state].color,
                        color: DECOR.whiteShort,
                        border: `1px solid ${colors.fg}`,
                        borderRadius: 6,
                        minHeight: 24,
                        outline: `1px solid ${colors.bg}`,
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      {a.state === "bloque" ? "Voir mon terminal" : "Répondre"}
                    </button>
                  </foreignObject>
                )}
              </g>
            )
          })}
      {onSelectTerminal &&
        liveAgents
          .filter(
            (a) =>
              hovered === a.id &&
              (!selectedRoom || opts?.walkAgents?.[a.id]?.pool === selectedRoom),
          )
          .map((a) => {
            const [x, y] = createIso().P(a.x, a.y, a.seat === false ? 0 : 0.38)
            const cardX = Math.max(viewBox[0] + 2, Math.min(viewBox[0] + viewBox[2] - 182, x - 90))
            const cardY = Math.max(viewBox[1] + 2, Math.min(viewBox[1] + viewBox[3] - 120, y - 180))
            const colors = dark ? LABEL.dark : LABEL.light
            return (
              <g key={`card-${a.id}`} pointerEvents="none">
                <path
                  d={`M${cardX + 90} ${cardY + 110} L${x} ${y - 35}`}
                  stroke={colors.border}
                  strokeWidth={1.5}
                  fill="none"
                />
                <path
                  d={`M${cardX + 84} ${cardY + 109} L${cardX + 90} ${cardY + 117} L${cardX + 96} ${cardY + 109} Z`}
                  fill={colors.bg}
                  stroke={colors.border}
                />
                <rect
                  x={cardX + 2}
                  y={cardY + 3}
                  width={180}
                  height={110}
                  rx={10}
                  fill={colors.fg}
                  opacity={0.18}
                />
                <rect
                  x={cardX}
                  y={cardY}
                  width={180}
                  height={110}
                  rx={10}
                  fill={colors.bg}
                  stroke={colors.border}
                />
                <foreignObject x={cardX} y={cardY} width={180} height={110}>
                  <AgentCard
                    agent={a}
                    role={opts?.walkAgents?.[a.id]?.role ?? "agent"}
                    since={stateTimes?.get(a.id)?.since ?? clock}
                    now={clock}
                    dark={dark}
                  />
                </foreignObject>
              </g>
            )
          })}
    </svg>
  )
}
