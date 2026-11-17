import { expect, it } from "vitest"

import { aiProfileEnv } from "./env.js"

it("sets exactly the profile environment and falls back for haiku", () => {
  const profile = {
    id: "test",
    name: "Test",
    provider: "other" as const,
    url: "https://example.test",
    model: "main",
    fastModel: "fast",
  }
  expect(aiProfileEnv(profile, "fake", "folder")).toEqual({
    ANTHROPIC_BASE_URL: profile.url,
    ANTHROPIC_AUTH_TOKEN: "fake",
    ANTHROPIC_API_KEY: "",
    ANTHROPIC_MODEL: "main",
    ANTHROPIC_DEFAULT_FABLE_MODEL: "main",
    ANTHROPIC_DEFAULT_OPUS_MODEL: "main",
    ANTHROPIC_DEFAULT_SONNET_MODEL: "main",
    ANTHROPIC_DEFAULT_HAIKU_MODEL: "fast",
    CLAUDE_CODE_SUBAGENT_MODEL: "main",
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
    CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS: "1",
    CLAUDE_CONFIG_DIR: "folder",
  })
  const { fastModel: _fastModel, ...withoutFastModel } = profile
  expect(aiProfileEnv(withoutFastModel, "fake", "folder").ANTHROPIC_DEFAULT_HAIKU_MODEL).toBe(
    "main",
  )
})
