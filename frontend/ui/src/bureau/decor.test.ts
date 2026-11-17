import type { JSX } from "react"

import { describe, expect, it } from "../test"
import { CommonRoomDecor, CorridorBench, DeskFurniture, PerimeterTree } from "./decor"
import type { CommonRoomKind } from "./decor"

type Props = {
  className?: string
  viewBox?: string
  shapeRendering?: string
  fill?: string
  x?: number
  y?: number
  width?: number
  height?: number
  children?: unknown
}

type Node = { type: string; props: Props }

const asNode = (value: unknown): Node | null => {
  if (!value || typeof value !== "object") {
    return null
  }
  const candidate = value as { type: unknown; props?: unknown }
  if (
    typeof candidate.type !== "string" ||
    typeof candidate.props !== "object" ||
    candidate.props === null
  ) {
    return null
  }
  return { type: candidate.type, props: candidate.props as Props }
}

/** Parcourt récursivement les éléments React natifs (type chaîne) d'un arbre rendu en direct. */
const collectNodes = (tree: JSX.Element): Node[] => {
  const out: Node[] = []
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) {
      for (const child of value) walk(child)
      return
    }
    if (
      value &&
      typeof value === "object" &&
      "type" in value &&
      typeof value.type === "symbol" &&
      "props" in value
    ) {
      walk((value.props as { children?: unknown }).children)
      return
    }
    const node = asNode(value)
    if (!node) {
      return
    }
    out.push(node)
    const { children } = node.props
    if (Array.isArray(children)) {
      for (const child of children) {
        walk(child)
      }
      return
    }
    walk(children)
  }
  walk(tree)
  return out
}

const rectsOf = (tree: JSX.Element): Props[] =>
  collectNodes(tree)
    .filter((node) => node.type === "rect")
    .map((node) => node.props)

describe("DeskFurniture", () => {
  it("rend un SVG valide avec tapis, meubles et écran", () => {
    const tree = DeskFurniture({ tint: 0 })
    const root = asNode(tree)
    expect(root?.type).toBe("svg")
    expect(rectsOf(tree).length).toBeGreaterThan(5)
  })

  it("la lampe porte la classe bureau-lamp-N (tint 0 à 5, négatif inclus)", () => {
    for (const tint of [0, 1, 2, 3, 4, 5, -1, 7]) {
      const lamp = collectNodes(DeskFurniture({ tint })).find((node) =>
        /^bureau-lamp-\d+$/.test(node.props.className ?? ""),
      )
      expect(lamp, `lampe manquante pour tint=${tint}`).toBeDefined()
      expect(lamp?.props.className).toBe(`bureau-lamp-${Math.abs(tint) % 6}`)
    }
  })

  it("SVG avec shapeRendering crispEdges et viewBox entier", () => {
    for (const tint of [-3, 9, 42]) {
      const root = asNode(DeskFurniture({ tint }))
      expect(root?.props.shapeRendering).toBe("crispEdges")
      expect(root?.props.viewBox).toBe("0 0 64 44")
    }
  })

  it("au moins une variante de mobilier par teinte : la signature entière distingue les 6 teintes", () => {
    // La lumière est la variante visible entre salles : la lampe change avec
    // tint (classe bureau-lamp-N), le reste du mobilier reste stable.
    const signature = (tint: number): string =>
      rectsOf(DeskFurniture({ tint }))
        .map(({ x, y, fill, className }) => `${x},${y},${fill},${className ?? ""}`)
        .toSorted()
        .join("|")
    const all = [0, 1, 2, 3, 4, 5].map(signature)
    expect(new Set(all).size).toBe(6)
  })

  it("l'écran à animer (clignotement en steps()) porte l'index bureau-screen-lines", () => {
    for (const tint of [0, 3]) {
      const screen = collectNodes(DeskFurniture({ tint })).find(
        (node) => node.props.className === "bureau-screen-lines",
      )
      expect(screen?.type, `index d'écran manquant pour tint=${tint}`).toBe("g")
    }
  })

  it("le tapis posé au sol est sous le reste du mobilier", () => {
    const rects = rectsOf(DeskFurniture({ tint: 1 }))
    const rug = rects.findIndex(({ y, fill }) => Number(y) === 30 && fill === "#334155")
    const desk = rects.findIndex(({ y, fill }) => Number(y) === 18 && fill === "#78350f")
    expect(rug).toBeGreaterThan(-1)
    expect(desk).toBeGreaterThan(rug)
  })

  it("contient les groupes d'animation d'ambiance", () => {
    const classes = collectNodes(DeskFurniture({ tint: 0 }))
      .map((node) => node.props.className ?? "")
      .filter(Boolean)
    expect(classes).toContain("bureau-screen-lines")
    expect(classes).toContain("bureau-plant")
    expect(classes).toContain("bureau-lamp-glow")
  })
})

describe("CommonRoomDecor", () => {
  const kinds: CommonRoomKind[] = ["salon", "cafe", "reunion"]

  it.each(kinds)("rend un SVG valide pour kind=%s", (kind: CommonRoomKind) => {
    const tree = CommonRoomDecor({ kind })
    const root = asNode(tree)
    expect(root?.type).toBe("svg")
    expect(root?.props.shapeRendering).toBe("crispEdges")
    expect(root?.props.viewBox).toBe("0 0 64 44")
    expect(rectsOf(tree).length).toBeGreaterThan(3)
  })

  it("trois kinds distincts donnent trois décors distincts", () => {
    const signature = (kind: CommonRoomKind): string =>
      rectsOf(CommonRoomDecor({ kind }))
        .map(({ x, y, fill }) => `${x},${y},${fill}`)
        .toSorted()
        .join("|")
    const salon = signature("salon")
    const cafe = signature("cafe")
    const reunion = signature("reunion")
    expect(salon).not.toBe(cafe)
    expect(cafe).not.toBe(reunion)
    expect(salon).not.toBe(reunion)
  })

  it("cafe contient la machine à café et sa vapeur animée, reunion la grande table centrale", () => {
    const cafeFills = rectsOf(CommonRoomDecor({ kind: "cafe" })).map(({ fill }) => fill)
    expect(cafeFills).toContain("#334155")
    const cafeClasses = collectNodes(CommonRoomDecor({ kind: "cafe" })).map(
      (node) => node.props.className ?? "",
    )
    expect(cafeClasses).toContain("bureau-steam")
    const reunionRects = rectsOf(CommonRoomDecor({ kind: "reunion" }))
    expect(reunionRects.some(({ width }) => Number(width) === 36)).toBe(true)
  })
})

describe("CorridorBench et PerimeterTree", () => {
  it("CorridorBench rend un banc valide", () => {
    const root = asNode(CorridorBench())
    expect(root?.type).toBe("svg")
    expect(root?.props.shapeRendering).toBe("crispEdges")
    expect(rectsOf(CorridorBench()).length).toBeGreaterThan(2)
  })

  it("PerimeterTree rend un arbre valide", () => {
    const root = asNode(PerimeterTree())
    expect(root?.type).toBe("svg")
    expect(root?.props.shapeRendering).toBe("crispEdges")
    expect(rectsOf(PerimeterTree()).length).toBeGreaterThan(2)
  })
})
