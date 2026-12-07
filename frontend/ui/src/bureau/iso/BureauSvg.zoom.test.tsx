import { render } from "@novadeck/test-kit/render"
import { act, createElement, useState } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { BureauSvg } from "./BureauSvg"
import { DEMO_QG, roomFrames } from "./scene-qg"
import { roomViewBox } from "./zoom"

const Harness = () => {
  const [room, select] = useState<string | null>(null)
  return <BureauSvg selectedRoom={room} onSelectRoom={select} walking={{}} />
}
const box = (svg: Element) => svg.getAttribute("viewBox")!.split(" ").map(Number)
const event = (element: Element, value: Event) => act(() => element.dispatchEvent(value))
const setup = (reduced: boolean) => {
  vi.stubGlobal("matchMedia", () => ({
    matches: reduced,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  const callbacks = new Map<number, FrameRequestCallback>()
  let next = 0
  const raf = vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
    callbacks.set(++next, callback)
    return next
  })
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
    callbacks.delete(id)
  })
  render(createElement(Harness))
  const svg = document.querySelector("svg")!
  vi.spyOn(svg, "getBoundingClientRect").mockReturnValue({
    left: 0,
    top: 0,
    width: 1280,
    height: 700,
  } as DOMRect)
  const tick = (time: number) => {
    const pending = [...callbacks.values()]
    callbacks.clear()
    act(() => pending.forEach((callback) => callback(time)))
  }
  return { svg, raf, callbacks, tick }
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("zoom interactif", () => {
  it("arrête le zoom lorsque le document devient caché et le reprend ensuite", () => {
    const { svg, callbacks, tick } = setup(false)
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false)
    event(
      svg.querySelector('[aria-label="Pôle Recherche"]')!,
      new MouseEvent("click", { bubbles: true }),
    )
    tick(0)
    expect(callbacks.size).toBe(1)
    hidden.mockReturnValue(true)
    act(() => document.dispatchEvent(new Event("visibilitychange")))
    expect(callbacks.size).toBe(0)
    hidden.mockReturnValue(false)
    act(() => document.dispatchEvent(new Event("visibilitychange")))
    expect(callbacks.size).toBe(1)
  })
  it("anime seulement pendant 450 ms et ouvre la pièce au clavier", () => {
    const { svg, raf, callbacks, tick } = setup(false)
    expect(raf).not.toHaveBeenCalled()
    event(
      svg.querySelector('[aria-label="Pôle Recherche"]')!,
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
    )
    tick(0)
    tick(225)
    expect(callbacks.size).toBe(1)
    tick(450)
    expect(box(svg)).toEqual(roomViewBox(roomFrames()[0]!, DEMO_QG))
    expect(callbacks.size).toBe(0)
  })

  it("saute directement en mouvement réduit et borne la molette autour du pointeur", () => {
    const { svg, raf } = setup(true)
    event(
      svg.querySelector('[aria-label="Pôle Recherche"]')!,
      new MouseEvent("click", { bubbles: true }),
    )
    const base = box(svg)
    expect(base).toEqual(roomViewBox(roomFrames()[0]!, DEMO_QG))
    expect(raf).not.toHaveBeenCalled()
    const x = base[0]! + base[2]! * 0.25,
      y = base[1]! + base[3]! * 0.25
    event(
      svg,
      new WheelEvent("wheel", {
        deltaY: -10000,
        clientX: 320,
        clientY: 175,
        bubbles: true,
        cancelable: true,
      }),
    )
    const zoomed = box(svg)
    expect(zoomed[2]).toBeCloseTo(base[2]! / 3)
    expect(zoomed[0]! + zoomed[2]! * 0.25).toBeCloseTo(x)
    expect(zoomed[1]! + zoomed[3]! * 0.25).toBeCloseTo(y)
    event(
      svg,
      new WheelEvent("wheel", {
        deltaY: 10000,
        clientX: 320,
        clientY: 175,
        bubbles: true,
        cancelable: true,
      }),
    )
    expect(box(svg)[2]).toBeCloseTo(base[2]!)
  })

  it("glisse et recentre au double-clic", () => {
    const { svg } = setup(true)
    event(
      svg.querySelector('[aria-label="Pôle Recherche"]')!,
      new MouseEvent("click", { bubbles: true }),
    )
    const base = box(svg)
    Object.defineProperty(svg, "setPointerCapture", { value: () => {} })
    const pointer = (type: string, x: number, y: number) => {
      const e = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y })
      Object.defineProperty(e, "pointerId", { value: 1 })
      event(svg, e)
    }
    pointer("pointerdown", 100, 100)
    pointer("pointermove", 200, 150)
    pointer("pointerup", 200, 150)
    expect(box(svg)[0]).toBeLessThan(base[0]!)
    event(svg, new MouseEvent("dblclick", { bubbles: true }))
    expect(box(svg)).toEqual(base)
  })

  it("accepte le clic sur le panneau et le pincement", () => {
    const { svg } = setup(true)
    event(svg.querySelector('[data-room-sign="rech"]')!, new MouseEvent("click", { bubbles: true }))
    const base = box(svg)
    Object.defineProperty(svg, "setPointerCapture", { value: () => {} })
    const pointer = (type: string, id: number, x: number) => {
      const e = new MouseEvent(type, { bubbles: true, clientX: x, clientY: 100 })
      Object.defineProperty(e, "pointerId", { value: id })
      event(svg, e)
    }
    pointer("pointerdown", 1, 100)
    pointer("pointerdown", 2, 200)
    pointer("pointermove", 2, 300)
    expect(box(svg)[2]).toBeCloseTo(base[2]! / 2)
  })

  it("masque les autres pièces et garde les éléments de la pièce sélectionnée", () => {
    const { svg } = setup(true)
    event(
      svg.querySelector('[aria-label="Pôle Recherche"]')!,
      new MouseEvent("click", { bubbles: true }),
    )
    const inside = svg.querySelectorAll('[data-zoom-room="rech"]')
    const outside = svg.querySelectorAll('[data-zoom-room="page"], [data-zoom-room="outside"]')
    expect(inside.length).toBeGreaterThan(0)
    expect(outside.length).toBeGreaterThan(0)
    expect([...inside].every((node) => node.getAttribute("opacity") === "1")).toBe(true)
    expect([...outside].every((node) => node.getAttribute("opacity") === "0")).toBe(true)
  })
})
