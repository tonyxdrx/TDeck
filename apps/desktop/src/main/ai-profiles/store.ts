import { readFileSync } from "node:fs"
import { mkdir, rename, writeFile } from "node:fs/promises"
import { dirname } from "node:path"

import type { Log } from "@novadeck/log"
import {
  type AiProfile,
  type AiProfileView,
  checkAiProfile,
  keyHint,
} from "@novadeck/protocol/ai-profiles"
import type { AiProfileSaved, AiProfileTest } from "@novadeck/protocol/bridge"
import type { IpcMain } from "electron"

import {
  type AiProfileEnvs,
  aiProfilesChannel,
  deleteAiProfileChannel,
  saveAiProfileChannel,
  testAiProfileChannel,
} from "../../bridge.js"
import { behindKeyring, keyrings, type KeyStorage } from "../transcript-key.js"
import { aiProfileEnv } from "./env.js"
import { probeAiProfile } from "./probe.js"

// Personal build: AI profiles, Claude Code on another model (see the runner's
// terminals/profiles.ts). A profile's key lives here alone, in the main process, wrapped by
// the system's secret store (DPAPI on Windows) as the transcript key is; the page only ever
// sees its last four characters, and the runner gets it in memory, over the parent port.

/** A profile as the file keeps it: its key wrapped, base64, and the hint of it. */
type Kept = { readonly profile: AiProfile; readonly keyHint: string; readonly key: string }

const keptOf = (value: unknown): Kept[] => {
  const entries = (value as { profiles?: unknown } | null)?.profiles
  if (!Array.isArray(entries)) return []
  return entries.flatMap((entry: unknown) => {
    const { profile, keyHint: hint, key } = (entry ?? {}) as Record<string, unknown>
    const checked = checkAiProfile(profile, [])
    return checked.ok && typeof hint === "string" && typeof key === "string"
      ? [{ profile: checked.profile, keyHint: hint, key }]
      : []
  })
}

/**
 * The AI profiles kept in `file`. A file that is missing or broken reads as none, and an
 * entry that is not valid is left out. A key is kept only once the system's secret store
 * wraps it, never in the clear: where it can't, as on a Linux without a keyring, saving a
 * key fails. A key that can no longer be unwrapped leaves its profile with none to start.
 */
export const keepAiProfiles = (host: {
  readonly file: string
  readonly storage: KeyStorage
  readonly platform: NodeJS.Platform
  readonly log: Log
}) => {
  const { file, storage, platform, log } = host
  let kept: readonly Kept[]
  try {
    kept = keptOf(JSON.parse(readFileSync(file, "utf8")))
  } catch {
    kept = []
  }
  let writing: Promise<void> = Promise.resolve()
  const write = (profiles: readonly Kept[]) => {
    writing = writing
      .catch(() => {})
      .then(async () => {
        await mkdir(dirname(file), { recursive: true })
        const next = `${file}.next`
        await writeFile(next, `${JSON.stringify({ profiles }, null, 2)}\n`, { mode: 0o600 })
        await rename(next, file)
      })
    return writing
  }
  const sealable = async (): Promise<boolean> =>
    !(platform === "linux" && !keyrings.has(storage.getSelectedStorageBackend())) &&
    (await storage.isAsyncEncryptionAvailable().catch(() => false))
  const seal = async (key: string): Promise<string | undefined> => {
    if (!(await sealable())) return undefined
    try {
      const wrapped = await storage.encryptStringAsync(key)
      return behindKeyring(platform, wrapped) ? wrapped.toString("base64") : undefined
    } catch {
      return undefined
    }
  }
  const unseal = async ({ profile, key }: Kept): Promise<string | undefined> => {
    try {
      const wrapped = Buffer.from(key, "base64")
      if (!behindKeyring(platform, wrapped)) throw new Error("The key is not behind a keyring.")
      return (await storage.decryptStringAsync(wrapped)).result
    } catch (error) {
      log.warn("ai-profiles.unreadable", "An AI profile's key could not be unwrapped.", {
        data: { profile: profile.id },
        err: error,
      })
      return undefined
    }
  }
  const list = (): AiProfileView[] =>
    kept.map(({ profile, keyHint: hint }) => ({ ...profile, keyHint: hint }))
  return {
    list,
    /**
     * Saves `draft`, a new profile or a change to one, with `key`, or keeping its own where
     * none is given; answers the profiles as kept, or why not.
     */
    save: async (draft: unknown, key: unknown): Promise<AiProfileSaved> => {
      const given = typeof key === "string" && key !== "" ? key : undefined
      const checked = checkAiProfile(
        draft,
        kept.map(({ profile }) => profile),
        given,
      )
      if (!checked.ok) return checked
      const { profile } = checked
      const before = kept.find((each) => each.profile.id === profile.id)
      let sealed = before && { key: before.key, keyHint: before.keyHint }
      if (given !== undefined) {
        const wrapped = await seal(given)
        if (wrapped === undefined)
          return {
            ok: false,
            errors: ["Chiffrement indisponible sur ce système : la clé n'est pas enregistrée."],
          }
        sealed = { key: wrapped, keyHint: keyHint(given) }
      }
      if (!sealed) return { ok: false, errors: ["La clé API est obligatoire."] }
      const entry = { profile, ...sealed }
      kept = before ? kept.map((each) => (each === before ? entry : each)) : [...kept, entry]
      await write(kept)
      return { ok: true, profiles: list() }
    },
    remove: async (id: unknown): Promise<AiProfileView[]> => {
      kept = kept.filter(({ profile }) => profile.id !== id)
      await write(kept)
      return list()
    },
    /** The profile's key, unwrapped; undefined where there is none or it can't be read. */
    key: async (id: string): Promise<string | undefined> => {
      const found = kept.find(({ profile }) => profile.id === id)
      return found && unseal(found)
    },
    /**
     * Each profile's variables, with Claude's `folder` as its home, for the runner; one
     * whose key can't be read is left out, so its terminals start no Claude.
     */
    envs: async (folder: string): Promise<AiProfileEnvs> => {
      const keys = await Promise.all(kept.map(unseal))
      return Object.fromEntries(
        kept.flatMap(({ profile }, index) => {
          const key = keys[index]
          return key === undefined
            ? []
            : [
                [
                  profile.id,
                  { provider: profile.provider, env: aiProfileEnv(profile, key, folder) },
                ],
              ]
        }),
      )
    },
  }
}

/**
 * Answers the page's requests on the AI profiles: list, save, delete and test. `window`
 * names the window of a request from the app's own page, or undefined for any other sender,
 * which reads none and changes nothing. `changed` follows each change, to tell the runner.
 */
export const registerAiProfilesIpc = <Window>(
  ipc: Pick<IpcMain, "handle">,
  {
    window,
    profiles,
    fetch,
    changed,
  }: {
    readonly window: (event: Parameters<Parameters<IpcMain["handle"]>[1]>[0]) => Window | undefined
    readonly profiles: ReturnType<typeof keepAiProfiles>
    readonly fetch: typeof globalThis.fetch
    readonly changed: () => void
  },
): void => {
  const refused = "Pas permis d'ici."
  ipc.handle(aiProfilesChannel, (event) => (window(event) === undefined ? [] : profiles.list()))
  ipc.handle(
    saveAiProfileChannel,
    async (event, draft: unknown, key: unknown): Promise<AiProfileSaved> => {
      if (window(event) === undefined) return { ok: false, errors: [refused] }
      const saved = await profiles.save(draft, key)
      if (saved.ok) changed()
      return saved
    },
  )
  ipc.handle(deleteAiProfileChannel, async (event, id: unknown) => {
    if (window(event) === undefined) return []
    const left = await profiles.remove(id)
    changed()
    return left
  })
  ipc.handle(
    testAiProfileChannel,
    async (event, draft: unknown, key: unknown): Promise<AiProfileTest> => {
      if (window(event) === undefined) return { ok: false, message: refused }
      const given = typeof key === "string" && key !== "" ? key : undefined
      // Tested as it stands in the form, saved or not: no other profile's name counts.
      const checked = checkAiProfile(draft, [], given)
      if (!checked.ok) return { ok: false, message: checked.errors.join(" ") }
      const used = given ?? (await profiles.key(checked.profile.id))
      if (used === undefined) return { ok: false, message: "La clé API est obligatoire." }
      return probeAiProfile(checked.profile, used, fetch)
    },
  )
}
