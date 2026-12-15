import { readFileSync } from "node:fs"
import { mkdir, rename, writeFile } from "node:fs/promises"
import { dirname } from "node:path"

import { graphifyStats } from "@novadeck/runner/graphify"
import type { IpcMain } from "electron"

import { behindKeyring, keyrings, type KeyStorage } from "./transcript-key.js"

const originOf = (address: unknown): string | undefined => {
  if (typeof address !== "string") return undefined
  try {
    const url = new URL(address)
    if (url.username || url.password || url.search || url.hash) return undefined
    if (
      url.protocol !== "https:" &&
      !(url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1"))
    )
      return undefined
    return url.origin
  } catch {
    return undefined
  }
}

export const keepGraphify = ({
  file,
  storage,
  platform,
  fetcher = fetch,
}: {
  file: string
  storage: KeyStorage
  platform: NodeJS.Platform
  fetcher?: typeof fetch
}) => {
  let saved: { origin: string; wrapped: string } | undefined
  try {
    const value = JSON.parse(readFileSync(file, "utf8")) as { origin?: unknown; wrapped?: unknown }
    if (
      typeof value.origin === "string" &&
      originOf(value.origin) === value.origin &&
      typeof value.wrapped === "string"
    )
      saved = { origin: value.origin, wrapped: value.wrapped }
  } catch {
    /* No saved token. */
  }
  let queue = Promise.resolve()
  const write = (value: typeof saved) => {
    queue = queue
      .catch(() => {})
      .then(async () => {
        await mkdir(dirname(file), { recursive: true })
        const next = `${file}.next`
        await writeFile(next, JSON.stringify(value ?? null), { mode: 0o600 })
        await rename(next, file)
      })
    return queue
  }
  return {
    has: (address: unknown) => Boolean(saved && originOf(address) === saved.origin),
    save: async (address: unknown, token: unknown): Promise<{ ok: boolean; message?: string }> => {
      const origin = originOf(address)
      if (
        !origin ||
        typeof token !== "string" ||
        !token ||
        [...token].some(
          (char) => char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127 || /\s/.test(char),
        ) ||
        token.length > 4096
      )
        return { ok: false, message: "Adresse ou jeton invalide." }
      try {
        if (
          (platform === "linux" && !keyrings.has(storage.getSelectedStorageBackend())) ||
          !(await storage.isAsyncEncryptionAvailable())
        )
          throw new Error()
        const wrapped = await storage.encryptStringAsync(token)
        if (!behindKeyring(platform, wrapped)) throw new Error()
        const next = { origin, wrapped: wrapped.toString("base64") }
        await write(next)
        saved = next
        return { ok: true }
      } catch {
        return { ok: false, message: "Chiffrement indisponible : le jeton n'est pas enregistré." }
      }
    },
    clear: async () => {
      await write(undefined)
      saved = undefined
    },
    stats: async (address: string) => {
      const origin = originOf(address)
      if (!origin)
        return {
          ok: false as const,
          message: "Adresse invalide : utilisez HTTPS ou une adresse locale.",
        }
      let token: string | undefined
      if (saved?.origin === origin) {
        try {
          const wrapped = Buffer.from(saved.wrapped, "base64")
          if (!behindKeyring(platform, wrapped)) throw new Error()
          token = (await storage.decryptStringAsync(wrapped)).result
        } catch {
          return { ok: false as const, message: "Jeton enregistré illisible." }
        }
      }
      return graphifyStats(address, fetcher, token)
    },
  }
}

export const registerGraphifyIpc = <Window>(
  ipc: Pick<IpcMain, "handle">,
  window: (event: Electron.IpcMainInvokeEvent) => Window | undefined,
  graphify: ReturnType<typeof keepGraphify>,
) => {
  ipc.handle(
    "novadeck:graphify-has",
    (event, address: unknown) => window(event) !== undefined && graphify.has(address),
  )
  ipc.handle("novadeck:graphify-save", (event, address: unknown, token: unknown) =>
    window(event) === undefined
      ? { ok: false, message: "Accès refusé." }
      : graphify.save(address, token),
  )
  ipc.handle("novadeck:graphify-clear", async (event) => {
    if (window(event) !== undefined) await graphify.clear()
  })
  ipc.handle("novadeck:graphify-stats", (event, address: unknown) =>
    window(event) === undefined || typeof address !== "string"
      ? { ok: false, message: "Accès refusé." }
      : graphify.stats(address),
  )
}
