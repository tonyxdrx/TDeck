import { once } from "node:events"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { createServer } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { describe, expect, it, vi } from "vitest"

import { keepGraphify, registerGraphifyIpc } from "./graphify.js"
import type { KeyStorage } from "./transcript-key.js"

const token = "fake-graphify-56789"
const storage = (available = true): KeyStorage => ({
  isAsyncEncryptionAvailable: async () => available,
  encryptStringAsync: async (value) => Buffer.from(`v10${[...value].toReversed().join("")}`),
  decryptStringAsync: async (wrapped) => ({
    result: [...wrapped.subarray(3).toString()].toReversed().join(""),
    shouldReEncrypt: false,
  }),
  getSelectedStorageBackend: () => "unknown",
})

describe("Graphify credentials", () => {
  it("keeps the token encrypted, scoped to its origin, and never follows redirects", async () => {
    const folder = mkdtempSync(join(tmpdir(), "graphify-test-"))
    const headers: (string | undefined)[] = []
    const target = createServer((request, response) => {
      headers.push(request.headers.authorization)
      response.writeHead(401)
      response.end()
    })
    const redirect = createServer((request, response) => {
      headers.push(request.headers.authorization)
      response.writeHead(302, {
        location: `http://127.0.0.1:${(target.address() as { port: number }).port}/`,
      })
      response.end()
    })
    target.listen(0, "127.0.0.1")
    redirect.listen(0, "127.0.0.1")
    await Promise.all([once(target, "listening"), once(redirect, "listening")])
    const first = `http://127.0.0.1:${(redirect.address() as { port: number }).port}/mcp`
    const second = `http://127.0.0.1:${(target.address() as { port: number }).port}/mcp`
    try {
      const file = join(folder, "token.json")
      const graphify = keepGraphify({ file, storage: storage(), platform: "win32" })
      expect(await graphify.save(first, token)).toEqual({ ok: true })
      expect(readFileSync(file, "utf8")).not.toContain(token)
      expect(graphify.has(first)).toBe(true)
      expect(graphify.has(second)).toBe(false)
      expect(JSON.stringify(await graphify.stats(first))).not.toContain(token)
      expect(headers).toEqual([`Bearer ${token}`])
      const denied = await graphify.stats(second)
      expect(JSON.stringify(denied)).not.toContain(token)
      expect(headers).toEqual([`Bearer ${token}`, undefined])
      expect(await graphify.stats("http://example.test/mcp")).toMatchObject({ ok: false })
      await graphify.clear()
      expect(graphify.has(first)).toBe(false)
      expect(keepGraphify({ file, storage: storage(), platform: "win32" }).has(first)).toBe(false)
    } finally {
      target.close()
      redirect.close()
      rmSync(folder, { recursive: true, force: true })
    }
  })
  it("refuses storage when encryption is unavailable", async () => {
    const folder = mkdtempSync(join(tmpdir(), "graphify-test-"))
    try {
      const graphify = keepGraphify({
        file: join(folder, "token.json"),
        storage: storage(false),
        platform: "win32",
        fetcher: vi.fn<typeof fetch>(),
      })
      const result = await graphify.save("https://example.test/mcp", token)
      expect(result.ok).toBe(false)
      expect(JSON.stringify(result)).not.toContain(token)
      expect(graphify.has("https://example.test/mcp")).toBe(false)
    } finally {
      rmSync(folder, { recursive: true, force: true })
    }
  })
  it("returns only token presence and sanitized errors through IPC", async () => {
    const folder = mkdtempSync(join(tmpdir(), "graphify-test-"))
    try {
      const graphify = keepGraphify({
        file: join(folder, "token.json"),
        storage: storage(),
        platform: "win32",
        fetcher: vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 401 })),
      })
      const handlers = new Map<string, (...args: unknown[]) => unknown>()
      registerGraphifyIpc(
        { handle: (name: string, handler: never) => void handlers.set(name, handler) } as never,
        (event) => (event ? {} : undefined),
        graphify,
      )
      const address = "https://example.test/mcp"
      const saved = await handlers.get("novadeck:graphify-save")!({}, address, token)
      const present = await handlers.get("novadeck:graphify-has")!({}, address)
      const stats = await handlers.get("novadeck:graphify-stats")!({}, address)
      expect(present).toBe(true)
      expect(stats).toEqual({ ok: false, message: "Jeton refusé par Graphify." })
      expect(JSON.stringify([saved, present, stats])).not.toContain(token)
      await handlers.get("novadeck:graphify-clear")!({})
      expect(await handlers.get("novadeck:graphify-has")!({}, address)).toBe(false)
    } finally {
      rmSync(folder, { recursive: true, force: true })
    }
  })
})
