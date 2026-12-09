import type { TokenUsage } from "@novadeck/protocol"

/**
 * A JSON object's fields, whatever holds them: a tool call's input, a hook's payload, a
 * transcript's record, a harness's settings. Each is read as `Fields`, never as a mutable
 * record, and told apart from anything else by these helpers alone.
 */
export type Fields = Readonly<Record<string, unknown>>

/** Whether a value is a JSON object: not null, and no array. */
export const isFields = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** A value's fields, where it is a JSON object; undefined for anything else. */
export const fieldsOf = (value: unknown): Fields | undefined =>
  isFields(value) ? value : undefined

/** The fields of JSON text holding an object, as a transcript's line; undefined for anything else. */
export const parseFields = (text: string): Fields | undefined => {
  try {
    return fieldsOf(JSON.parse(text))
  } catch {
    return undefined
  }
}

/** A measured number of tokens. A reported zero is a reading too. */
export const tokenCount = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined

/** Separate counters as reported by Claude Code and Antigravity. */
export const splitTokenUsage = (value: unknown): TokenUsage | undefined => {
  if (!isFields(value)) return undefined
  const input = tokenCount(value.input_tokens)
  const output = tokenCount(value.output_tokens)
  const cacheRead = tokenCount(value.cache_read_input_tokens)
  const cacheWrite = tokenCount(value.cache_creation_input_tokens)
  if ([input, output, cacheRead, cacheWrite].every((count) => count === undefined)) return undefined
  return {
    ...(input !== undefined && { input }),
    ...(output !== undefined && { output }),
    ...(cacheRead !== undefined && { cacheRead }),
    ...(cacheWrite !== undefined && { cacheWrite }),
  }
}
