import { randomUUID } from "node:crypto"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { nativeStandIn } from "@novadeck/terminal/testing"

import { describe, expect, it } from "../test.js"
import type { Resources } from "../testing/resources.js"
import { plainSealer } from "../testing/sealing.js"
import { Terminals } from "./manager.js"
import { isPersonsClaude, prepareProfilesFolder, type ProfileWiring } from "./profiles.js"

const cwd = process.cwd()
const profileEnv = {
  ANTHROPIC_BASE_URL: "https://example.test",
  ANTHROPIC_AUTH_TOKEN: "fake-key",
  ANTHROPIC_API_KEY: "",
  CLAUDE_CONFIG_DIR: "/profiles",
}

// The profiles as the app sent them, and the terminals' profiles as the store keeps them.
const wiring = (envs: Record<string, Record<string, string>>, kept = new Map<string, string>()) =>
  ({
    launch: async (profile) => {
      const env = envs[profile]
      return env && { provider: "deepseek", env }
    },
    list: async () => Object.keys(envs),
    of: (terminalId) => kept.get(terminalId),
    keep: (terminalId, profile) => void kept.set(terminalId, profile),
  }) satisfies ProfileWiring

describe("a terminal's AI profile", () => {
  // The environment each shell was spawned with, by a stand-in pty.
  const managerWith = (resources: Resources, profiles: ProfileWiring) => {
    const spawned: NodeJS.ProcessEnv[] = []
    const standIn = nativeStandIn()
    const manager = new Terminals({
      shell: process.execPath,
      env: { PS1: "" },
      redactor: { redact: async ({ text }) => text, close: async () => {} },
      sealer: plainSealer(),
      profiles,
      pty: {
        native: ((file, args, options) => {
          spawned.push({ ...(options as { env: NodeJS.ProcessEnv }).env })
          return standIn.spawn(file, args, options)
        }) as typeof standIn.spawn,
      },
    })
    resources.defer(() => manager.shutdown())
    const create = (
      input: { id?: string; profile?: string; restore?: boolean; command?: string } = {},
    ) =>
      manager.create(
        { id: randomUUID(), sessionId: "session", cwd, cols: 80, rows: 24, ...input },
        "owner",
      )
    return { manager, spawned, create }
  }

  it("is given to its terminal alone: a terminal without one gets none of its variables", async ({
    resources,
  }) => {
    const { spawned, create } = managerWith(resources, wiring({ deepseek: profileEnv }))
    const profiled = await create({ profile: "deepseek" })
    const plain = await create()
    expect(spawned[0]).toMatchObject(profileEnv)
    // Its summary names the profile, which the client's Bureau shows; the other's names none.
    expect(profiled.profile).toBe("deepseek")
    expect(plain).not.toHaveProperty("profile")
    for (const name of Object.keys(profileEnv)) expect(spawned[1]).not.toHaveProperty(name)
  })

  it("is kept, so the terminal restored after a restart starts on the same one", async ({
    resources,
  }) => {
    const kept = new Map<string, string>()
    const id = randomUUID()
    const first = managerWith(resources, wiring({ deepseek: profileEnv }, kept))
    await first.create({ id, profile: "deepseek" })
    expect(kept.get(id)).toBe("deepseek")
    await first.manager.shutdown()
    // The app started again: the client restores the terminal, naming no profile.
    const again = managerWith(resources, wiring({ deepseek: profileEnv }, kept))
    const restored = await again.create({ id, restore: true })
    expect(again.spawned[0]).toMatchObject(profileEnv)
    expect(restored.profile).toBe("deepseek")
  })

  it("gone, starts a plain shell that runs nothing, never Claude on the subscription", async ({
    resources,
  }) => {
    const { spawned, create } = managerWith(resources, wiring({}))
    // Without the shell integration a command can't run, and asking for one fails: this
    // start succeeds because the command is dropped.
    await expect(create({ profile: "deepseek", command: "claude" })).resolves.toBeDefined()
    for (const name of Object.keys(profileEnv)) expect(spawned[0]).not.toHaveProperty(name)
  })
})

describe("the AI profiles' Claude folder", () => {
  it("is never the person's own Claude folder, nor inside it", () => {
    const home = join(tmpdir(), "home")
    expect(isPersonsClaude(join(home, ".claude"), {}, home)).toBe(true)
    expect(isPersonsClaude(join(home, ".claude", "profiles"), {}, home)).toBe(true)
    expect(
      isPersonsClaude("/elsewhere/claude", { CLAUDE_CONFIG_DIR: "/elsewhere/claude" }, home),
    ).toBe(true)
    expect(isPersonsClaude(join(home, "app", "claude-profils"), {}, home)).toBe(false)
    expect(isPersonsClaude(join(home, ".claude-profils"), {}, home)).toBe(false)
  })

  it("is prepared with onboarding done and auto mode off, and keeps what Claude wrote", async () => {
    const folder = mkdtempSync(join(tmpdir(), "claude-profils-"))
    try {
      writeFileSync(join(folder, "settings.json"), '{"enabledPlugins":{}}\n')
      await prepareProfilesFolder(folder)
      expect(JSON.parse(readFileSync(join(folder, ".claude.json"), "utf8"))).toMatchObject({
        hasCompletedOnboarding: true,
        autoUpdates: false,
        installMethod: "native",
      })
      expect(JSON.parse(readFileSync(join(folder, "settings.json"), "utf8"))).toEqual({
        enabledPlugins: {},
      })
    } finally {
      rmSync(folder, { recursive: true, force: true })
    }
  })

  it("gives a folder seeded before tony.3 its install method, and nothing else", async () => {
    const folder = mkdtempSync(join(tmpdir(), "claude-profils-"))
    try {
      writeFileSync(join(folder, ".claude.json"), '{"theme":"light","numStartups":3}\n')
      await prepareProfilesFolder(folder)
      expect(JSON.parse(readFileSync(join(folder, ".claude.json"), "utf8"))).toEqual({
        theme: "light",
        numStartups: 3,
        installMethod: "native",
      })
      writeFileSync(join(folder, ".claude.json"), '{"installMethod":"npm"}\n')
      await prepareProfilesFolder(folder)
      expect(readFileSync(join(folder, ".claude.json"), "utf8")).toBe('{"installMethod":"npm"}\n')
    } finally {
      rmSync(folder, { recursive: true, force: true })
    }
  })
})
