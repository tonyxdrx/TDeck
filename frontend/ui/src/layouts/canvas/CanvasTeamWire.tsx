import type { Team } from "@novadeck/core/derivations"
import { useStore, ViewportPortal, type ReactFlowState } from "@xyflow/react"
import { useCallback, useId, useLayoutEffect, useMemo, useRef } from "react"

import { chromeScaleAt, terminalHeaderHeight } from "./geometry"
import { wireCurve, wireRoute } from "./team-route"
import type { TerminalNode } from "./types"

type Props = {
  teams: readonly Team[]
  team: Team | undefined
  pageVisible: boolean
}

export const CanvasTeamWire = (props: Props): React.JSX.Element | null =>
  props.teams.length ? <TeamWires {...props} /> : null

const TeamWires = ({ teams, team, pageVisible }: Props): React.JSX.Element => {
  const marker = useId()
  const svg = useRef<SVGSVGElement>(null)
  const ids = useMemo(
    () => [...new Set(teams.flatMap(({ lead, workers }) => [lead, ...workers]))],
    [teams],
  )
  // Subscribe to the geometry of the linked nodes, never to the pan or terminal output.
  const members = useStore(
    useCallback(
      (state: ReactFlowState) =>
        JSON.stringify(
          ids.flatMap((id) => {
            const node = state.nodeLookup.get(id)
            if (!node || node.hidden || (node.data as TerminalNode["data"]).hiding) return []
            const { x, y } = node.internals.positionAbsolute
            return [
              [id, x, y, node.measured.width ?? node.width, node.measured.height ?? node.height],
            ]
          }),
        ),
      [ids],
    ),
  )
  const zoom = useStore((state) => state.transform[2])
  const routes = useMemo(() => {
    const rects = new Map(
      (JSON.parse(members) as [string, number, number, number | null, number | null][]).flatMap(
        ([id, x, y, width, height]) =>
          width && height ? [[id, { x, y, width, height }] as const] : [],
      ),
    )
    return teams.flatMap(({ lead, workers }) => {
      const source = rects.get(lead)
      if (!source) return []
      const header = 1 + (terminalHeaderHeight * chromeScaleAt(zoom)) / 2
      return workers.flatMap((id) => {
        const target = rects.get(id)
        return target ? [{ lead, id, route: wireRoute(source, target, header) }] : []
      })
    })
  }, [teams, members, zoom])

  useLayoutEffect(() => {
    const layer = svg.current
    const viewport = layer?.closest(".react-flow__viewport")
    if (!layer || !viewport || !routes.length) return
    const paths = [...layer.querySelectorAll("path[data-team-curve]")]
    const cards = new Map<string, Element>()
    const offsets = new Map<string, number>()
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let frame = 0

    const draw = (): void => {
      // Sample the painted card transform. CSS retains its phase during a drag.
      for (const id of ids) {
        let card = cards.get(id)
        if (!card?.isConnected) {
          card =
            viewport.querySelector(`[data-node="${CSS.escape(id)}"] > .terminal-visibility`) ??
            undefined
          if (card) cards.set(id, card)
        }
        const transform = card && getComputedStyle(card).transform
        offsets.set(
          id,
          transform && transform !== "none" ? new DOMMatrixReadOnly(transform).m42 : 0,
        )
      }
      routes.forEach(({ lead, id, route }, index) => {
        const path = paths[index]
        const curve = wireCurve(route, offsets.get(lead), offsets.get(id))
        if (path?.getAttribute("d") !== curve) path?.setAttribute("d", curve)
      })
      if (pageVisible && !motion.matches) frame = requestAnimationFrame(draw)
    }

    const refresh = (): void => {
      cancelAnimationFrame(frame)
      draw()
    }
    refresh()
    motion.addEventListener("change", refresh)
    return () => {
      cancelAnimationFrame(frame)
      motion.removeEventListener("change", refresh)
    }
  }, [ids, pageVisible, routes])

  return (
    <ViewportPortal>
      <svg ref={svg} className="canvas-team-wire" aria-hidden="true" width="1" height="1">
        <defs>
          <marker
            id={marker}
            viewBox="0 0 8 8"
            markerWidth={8 / zoom}
            markerHeight={8 / zoom}
            markerUnits="userSpaceOnUse"
            refX="8"
            refY="4"
            orient="auto"
          >
            <path d="M 0 0 L 8 4 L 0 8 Z" fill="context-stroke" />
          </marker>
        </defs>
        {routes.map(({ lead, id, route }) => (
          <path
            key={JSON.stringify([lead, id])}
            className="canvas-team-wire-line flow"
            data-team-curve
            data-selected={team?.lead === lead || undefined}
            d={wireCurve(route)}
            fill="none"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            markerEnd={`url(#${marker})`}
          />
        ))}
      </svg>
    </ViewportPortal>
  )
}
