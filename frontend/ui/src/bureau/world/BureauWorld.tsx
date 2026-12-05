import type { BureauDesk, BureauState } from "@novadeck/core/bureau"
import { useEffect, useMemo, useRef, useState } from "react"

import type { BureauSpeed } from "../bureau-settings"
import { worldLayout } from "./layout"
import type { WorldScene } from "./scene"
import { stepWalkers, type Walker } from "./walker"

const stateIcons: Record<BureauState, string> = {
  working: "⌨",
  waiting: "!",
  idle: "☕",
  done: "✓",
  error: "×",
}

const stateLabels: Record<BureauState, string> = {
  working: "Travaille",
  waiting: "Attend l'utilisateur",
  idle: "Au repos",
  done: "A fini",
  error: "Bloqué / Erreur",
}

const aiLabels: Readonly<Record<string, string>> = {
  claude: "Claude",
  codex: "Codex",
  agy: "Antigravity",
  deepseek: "DeepSeek",
  "ollama-kimi": "Kimi",
  "ollama-glm": "GLM",
}

const speeds: Record<BureauSpeed, number> = { slow: 0.6, normal: 1, fast: 1.6 }

const signature = (walkers: readonly Walker[]): string =>
  walkers
    .map((walker) => `${walker.terminalId}:${walker.place}:${walker.pose}:${walker.x},${walker.z}`)
    .join("|")

const darkScheme = (): boolean => document.documentElement.dataset.scheme === "dark"

export type BureauWorldProps = {
  readonly desks: readonly BureauDesk[]
  readonly speed: BureauSpeed
  readonly paused: boolean
  readonly zoom: number
  readonly onSelectTerminal: (terminalId: string) => void
}

// The layout only changes with who is there and who leads whom, not with each state.
const shapeKey = (desks: readonly BureauDesk[]): string =>
  desks.map((desk) => `${desk.terminalId}:${desk.ledBy ?? ""}:${desk.role}`).join("|")

export const BureauWorld = ({
  desks,
  speed,
  paused,
  zoom,
  onSelectTerminal,
}: BureauWorldProps): React.JSX.Element => {
  const host = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<WorldScene | null>(null)
  const walkers = useRef<readonly Walker[]>([])
  const latest = useRef({ desks, speed, paused, zoom })
  latest.current = { desks, speed, paused, zoom }
  const [labels, setLabels] = useState<ReadonlyMap<string, { x: number; y: number }>>(new Map())
  const [failed, setFailed] = useState(false)
  const wakeRef = useRef<() => void>(() => {})
  const shape = shapeKey(desks)
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- the shape key stands for the desks' layout
  const layout = useMemo(() => worldLayout(desks), [shape])

  // The engine loads only when the Bureau opens, and a new layout builds a new scene.
  useEffect(() => {
    const element = canvas.current
    const box = host.current
    if (!element || !box || layout.width === 0) return undefined
    let cancelled = false
    let frame = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    let last = 0
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)") ?? { matches: false }
    const resize = (): void => scene.current?.resize(box.clientWidth, box.clientHeight)
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize)
    const themeWatch = new MutationObserver(() => {
      scene.current?.setTheme(darkScheme())
      wake()
    })

    const project = (): void => {
      const current = scene.current
      if (!current) return
      const next = new Map<string, { x: number; y: number }>()
      for (const walker of walkers.current) {
        const point = current.project(walker.terminalId)
        if (point) next.set(walker.terminalId, point)
      }
      setLabels(next)
    }

    const tick = (now: number): void => {
      frame = 0
      const current = scene.current
      if (cancelled || !current || latest.current.paused || document.hidden) return
      const dt = last ? Math.min((now - last) / 1000, 0.25) : 0
      last = now
      const before = signature(walkers.current)
      walkers.current = stepWalkers(walkers.current, latest.current.desks, layout, now, dt, {
        reducedMotion: motion.matches,
        speed: speeds[latest.current.speed],
      })
      const moving = walkers.current.some((walker) => walker.path.length > 0)
      const changed = signature(walkers.current) !== before
      if (changed || moving || current.animating || dt === 0) {
        current.update(walkers.current, latest.current.desks)
        current.render(dt)
        project()
      }
      if (motion.matches || (!moving && !current.animating)) {
        // At rest nothing is drawn; a slow check still lets a celebration or a meeting end on time.
        last = 0
        timer = setTimeout(() => (frame = requestAnimationFrame(tick)), 1000)
        return
      }
      // 30 frames a second while someone walks, 10 for poses alone.
      timer = setTimeout(() => (frame = requestAnimationFrame(tick)), moving ? 33 : 100)
    }

    const wake = (): void => {
      clearTimeout(timer)
      timer = undefined
      if (!frame) frame = requestAnimationFrame(tick)
    }

    void import("./scene")
      .then(({ createScene }) => createScene(element, layout))
      .then((created) => {
        if (cancelled) return created.dispose()
        scene.current = created
        created.setTheme(darkScheme())
        created.setZoom(latest.current.zoom)
        resize()
        observer?.observe(box)
        themeWatch.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["data-scheme", "data-theme"],
        })
        wake()
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })

    const onVisibility = (): void => {
      if (!document.hidden) wake()
    }
    document.addEventListener("visibilitychange", onVisibility)
    wakeRef.current = wake
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      observer?.disconnect()
      themeWatch.disconnect()
      document.removeEventListener("visibilitychange", onVisibility)
      wakeRef.current = () => {}
      scene.current?.dispose()
      scene.current = null
    }
  }, [layout])

  useEffect(() => {
    scene.current?.setZoom(zoom)
    wakeRef.current()
  }, [zoom])
  useEffect(() => {
    if (!paused) wakeRef.current()
  }, [desks, speed, paused])

  const onCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>): void => {
    const rect = event.currentTarget.getBoundingClientRect()
    const picked = scene.current?.pick(event.clientX - rect.left, event.clientY - rect.top)
    if (picked) onSelectTerminal(picked)
  }

  return (
    <div className="bureau-world" ref={host}>
      <canvas className="bureau-world-canvas" ref={canvas} onClick={onCanvasClick} />
      {layout.width === 0 && <p className="bureau-world-failed">Aucun agent pour l'instant.</p>}
      {failed && <p className="bureau-world-failed">Le Bureau 3D n'a pas pu s'afficher.</p>}
      <div className="bureau-world-labels">
        {desks.map((desk) => {
          const point = labels.get(desk.terminalId)
          if (!point) return null
          const ai = aiLabels[desk.ai] ?? desk.ai
          return (
            <button
              key={desk.terminalId}
              type="button"
              className="bureau-tag"
              data-bureau-desk={desk.terminalId}
              data-state={desk.state}
              aria-label={`${desk.handle} (${ai}) — ${stateLabels[desk.state]} : ${desk.bubble}`}
              style={{ transform: `translate(${point.x}px, ${point.y}px)` }}
              onClick={() => onSelectTerminal(desk.terminalId)}
            >
              {desk.state !== "idle" && (
                <span className="bureau-tag-bubble" title={desk.bubble}>
                  {stateIcons[desk.state]} {desk.bubble}
                </span>
              )}
              <span className="bureau-tag-name">
                {desk.handle} <span className="bureau-tag-ai">{ai}</span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
