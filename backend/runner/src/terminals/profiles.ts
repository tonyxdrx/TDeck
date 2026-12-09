import { mkdir, readFile, writeFile } from "node:fs/promises"
import { homedir } from "node:os"
import { isAbsolute, join, relative, resolve } from "node:path"

import type { AiProfileLaunch } from "@novadeck/protocol/ai-profiles"

/**
 * Personal build: AI profiles, Claude Code started on another model through an
 * Anthropic-compatible API. They are Claude Code's alone, an exception to the repository's
 * Harness Parity the person chose: Codex and Antigravity have no such API to point at.
 *
 * The app's main process keeps the profiles and their keys, and sends the variables each
 * profile's terminals start with; the runner keeps them in memory only.
 */
export type ProfileWiring = {
  /**
   * The variables the profile's terminals start with, once the app has sent them;
   * undefined for a profile that is gone or whose key can't be read.
   */
  readonly launch: (profile: string) => Promise<AiProfileLaunch | undefined>
  /** Every profile's id that has variables to start with, once the app has sent them. */
  readonly list: () => Promise<readonly string[]>
  /** The profile the terminal started with, kept so a resume or restore takes the same. */
  readonly of: (terminalId: string) => string | undefined
  readonly keep: (terminalId: string, profile: string) => void
  /**
   * Makes the profiles' Claude folder ready, Novadeck's plugin in it, and says whether it
   * is; a terminal starts its profile without it all the same, unintegrated.
   */
  readonly ready?: () => Promise<boolean>
}

/**
 * The AI profile a terminal starts with, `asked` for it now (kept then for its resumes and
 * restores) or kept from before, with its variables; no `env` for a profile that is gone or
 * whose key can't be read. Undefined for a terminal with none.
 */
export const profileOf = async (
  profiles: ProfileWiring | undefined,
  terminalId: string,
  asked: string | undefined,
): Promise<({ readonly profile: string } & Partial<AiProfileLaunch>) | undefined> => {
  const profile = asked ?? profiles?.of(terminalId)
  if (profile === undefined) return undefined
  if (asked !== undefined) profiles?.keep(terminalId, profile)
  const launch = await profiles?.launch(profile)
  if (!launch) return { profile }
  // Its folder made ready, Novadeck's plugin in it; it starts unintegrated otherwise.
  await profiles?.ready?.().catch(() => false)
  return { profile, ...launch }
}

/** What a terminal whose profile is gone shows over its plain shell. */
export const lostProfileNote = (profile: string): string =>
  `Profil d'IA « ${profile} » introuvable, ou sa clé est illisible : Claude n'a pas été lancé ici, ` +
  "pour ne jamais passer en silence sur l'abonnement Claude. Recrée le profil dans Préférences › Perso."

/**
 * Whether `folder` is, or is inside, the person's own Claude folder (`~/.claude`, or the
 * one their CLAUDE_CONFIG_DIR names): the profiles' folder must never be, as the login of
 * the person's subscription lives there.
 */
export const isPersonsClaude = (
  folder: string,
  env: NodeJS.ProcessEnv = process.env,
  home: string = homedir(),
): boolean =>
  [join(home, ".claude"), env.CLAUDE_CONFIG_DIR]
    .filter((own): own is string => !!own)
    .some((own) => {
      const path = relative(resolve(own), resolve(folder))
      return path === "" || (!path.startsWith("..") && !isAbsolute(path))
    })

/**
 * Prepares the profiles' Claude folder as Novadeck's own end-to-end tests prepare a fake
 * Claude's (see ../e2e/agents/claude.ts): onboarding done, a theme chosen, no self-update,
 * and auto mode off, whose notice would otherwise wait for Enter behind a gateway. No folder
 * is trusted ahead. Files already there are Claude's own, and stay as they are, but for the
 * install method below.
 */
export const prepareProfilesFolder = async (folder: string): Promise<void> => {
  if (isPersonsClaude(folder)) throw new Error("The profiles' folder is the person's own Claude.")
  await mkdir(folder, { recursive: true, mode: 0o700 })
  const seed = async (name: string, value: unknown) => {
    try {
      await writeFile(join(folder, name), `${JSON.stringify(value, null, 2)}\n`, { flag: "wx" })
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
    }
  }
  await seed(".claude.json", {
    hasCompletedOnboarding: true,
    theme: "dark",
    autoUpdates: false,
    officialMarketplaceAutoInstall: false,
    installMethod: "native",
  })
  // A folder seeded before tony.3 has no install method, which /status reports as not set:
  // it gains that key alone, and a file Novadeck can't read stays as it is.
  const claudeJson = join(folder, ".claude.json")
  try {
    const config: unknown = JSON.parse(await readFile(claudeJson, "utf8"))
    if (config && typeof config === "object" && !("installMethod" in config))
      await writeFile(
        claudeJson,
        `${JSON.stringify({ ...config, installMethod: "native" }, null, 2)}\n`,
      )
  } catch {}
  await seed("settings.json", {
    permissions: { defaultMode: "default", disableAutoMode: "disable" },
  })
}
