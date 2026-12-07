import { defineConfig } from "vitest/config"

export default defineConfig({ test: { include: ["tools/maquette/export-ts.tsx"] } })
