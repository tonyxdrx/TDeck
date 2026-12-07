import { writeFile } from "node:fs/promises"
import { resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { createElement, type ReactNode } from "../../frontend/ui/node_modules/react"
import { renderToStaticMarkup } from "../../frontend/ui/node_modules/react-dom/server"
import { expect, test } from "vitest"

test("export SVG", async () => {
  const { MAQUETTE_MODULE, MAQUETTE_FUNCTION, MAQUETTE_OUTPUT, MAQUETTE_THEME = "light" } = process.env
  if (!MAQUETTE_MODULE || !MAQUETTE_FUNCTION || !MAQUETTE_OUTPUT) {
    throw new Error("Définir MAQUETTE_MODULE, MAQUETTE_FUNCTION et MAQUETTE_OUTPUT")
  }
  const module = await import(/* @vite-ignore */ pathToFileURL(resolve(MAQUETTE_MODULE)).href)
  const build = module[MAQUETTE_FUNCTION]
  if (typeof build !== "function") throw new Error(`Fonction introuvable : ${MAQUETTE_FUNCTION}`)
  // Les scènes prennent `dark: boolean`, comme sceneG(dark) en Python.
  const scene: { render: () => ReactNode } = await build(MAQUETTE_THEME === "dark")
  const svg = createElement("svg", { xmlns: "http://www.w3.org/2000/svg", viewBox: "0 0 1280 700", width: 1280, height: 700, fontFamily: "Inter, system-ui, sans-serif" }, scene.render())
  const markup = renderToStaticMarkup(svg)
  expect(markup.length).toBeGreaterThan(100)
  await writeFile(MAQUETTE_OUTPUT, markup, "utf8")
})
