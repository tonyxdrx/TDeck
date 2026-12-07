import { readFileSync, writeFileSync } from "node:fs"
import { Resvg } from "@resvg/resvg-js"
import { PNG } from "pngjs"
const [a, b, out] = process.argv.slice(2)
const r = (p) => PNG.sync.read(new Resvg(readFileSync(p), { background: "#ffffff", font: { loadSystemFonts: true, defaultFontFamily: "Segoe UI" } }).render().asPng())
const A = r(a), B = r(b), W = A.width + B.width + 20, H = Math.max(A.height, B.height)
const o = new PNG({ width: W, height: H }); o.data.fill(255)
PNG.bitblt(A, o, 0, 0, A.width, A.height, 0, 0); PNG.bitblt(B, o, 0, 0, B.width, B.height, A.width + 20, 0)
writeFileSync(out, PNG.sync.write(o))
