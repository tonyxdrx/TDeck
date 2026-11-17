import type { AiProfile } from "@novadeck/protocol/ai-profiles"

export const aiProfileEnv = (
  profile: AiProfile,
  key: string,
  configDir: string,
): Record<string, string> => ({
  ANTHROPIC_BASE_URL: profile.url,
  ANTHROPIC_AUTH_TOKEN: key,
  ANTHROPIC_API_KEY: "",
  ANTHROPIC_MODEL: profile.model,
  ANTHROPIC_DEFAULT_FABLE_MODEL: profile.model,
  ANTHROPIC_DEFAULT_OPUS_MODEL: profile.model,
  ANTHROPIC_DEFAULT_SONNET_MODEL: profile.model,
  ANTHROPIC_DEFAULT_HAIKU_MODEL: profile.fastModel ?? profile.model,
  CLAUDE_CODE_SUBAGENT_MODEL: profile.model,
  CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
  CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS: "1",
  CLAUDE_CONFIG_DIR: configDir,
})
