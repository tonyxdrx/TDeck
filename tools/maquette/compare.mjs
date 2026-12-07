import { readFileSync, writeFileSync } from "node:fs"
import { Resvg } from "@resvg/resvg-js"
import pixelmatch from "pixelmatch"
import { PNG } from "pngjs"

const [a, b, output = "diff.png"] = process.argv.slice(2)
if (!a || !b || process.argv.length > 5) {
  console.error("Usage: node compare.mjs <a.svg> <b.svg> [diff.png]")
  process.exit(2)
}
const width = 1280, height = 700
const render = (path) => {
  const png = new Resvg(readFileSync(path), {
    fitTo: { mode: "width", value: width },
    font: { loadSystemFonts: true, defaultFontFamily: "Segoe UI" },
  }).render().asPng()
  const image = PNG.sync.read(png)
  if (image.width !== width || image.height !== height) throw new Error(`${path}: dimensions attendues 1280×700`)
  return image.data
}
const diff = new PNG({ width, height })
const count = pixelmatch(render(a), render(b), diff.data, width, height, { threshold: 0.1 })
writeFileSync(output, PNG.sync.write(diff))
const percentage = count * 100 / (width * height)
console.log(`${percentage.toFixed(4)} % (${count} pixels)`)
if (percentage > 0.5) process.exitCode = 1
