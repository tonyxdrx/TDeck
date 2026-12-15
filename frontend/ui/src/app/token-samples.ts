import type { Telemetry, TelemetryReader } from "@novadeck/core/agents/telemetry"
import type { createStore } from "@novadeck/core/store"
import type { AgentUsage } from "@novadeck/core/types"
import { minute } from "@novadeck/core/units"

// Telemetry holds a session's running totals. What an agent spent between two reports is
// the nearest measure of a request: one report may cover several, never less than one, so
// counting them can miss a loop but never invents one. `input` is the prompt the model
// had not read before, cache writes included: harnesses differ in which of the two they
// report it under. What it reread from its cache is left out.
export type TokenSample = { readonly at: number; readonly input: number; readonly output: number }

type Held = {
  readonly usage: AgentUsage
  readonly samples: readonly TokenSample[]
}
export type TokenSamples = ReadonlyMap<string, Held>

export const noTokenSamples: TokenSamples = new Map()

const keptFor = 30 * minute
const keptAtMost = 300

const freshInput = ({ usage }: AgentUsage): number => (usage?.input ?? 0) + (usage?.cacheWrite ?? 0)

const sameRun = (before: AgentUsage, after: AgentUsage): boolean =>
  before.program === after.program &&
  before.profile === after.profile &&
  before.tokenRun === after.tokenRun

export const recordTokenSamples = (
  held: TokenSamples,
  telemetry: Telemetry,
  now: number,
): TokenSamples => {
  const next = new Map<string, Held>()
  for (const terminals of Object.values(telemetry)) {
    for (const [id, usage] of Object.entries(terminals)) {
      const before = held.get(id)
      if (before?.usage === usage) {
        next.set(id, before)
        continue
      }
      // The first report, or a new session's, is a total with no request to read in it.
      if (!before || !sameRun(before.usage, usage)) {
        next.set(id, { usage, samples: [] })
        continue
      }
      const input = freshInput(usage) - freshInput(before.usage)
      const output = (usage.usage?.output ?? 0) - (before.usage.usage?.output ?? 0)
      if (input < 0 || output < 0) {
        next.set(id, { usage, samples: [] })
        continue
      }
      const recent = before.samples.filter(({ at }) => at > now - keptFor)
      next.set(id, {
        usage,
        samples:
          output > 0
            ? [...recent, { at: usage.tokenSampleAt ?? now, input, output }].slice(-keptAtMost)
            : recent,
      })
    }
  }
  return next
}

export type RequestPace = { readonly perMinute: number; readonly minutes: number }

/** How many minutes in a row, up to now, held at least `perMinute` requests. */
export const requestPace = (
  samples: readonly TokenSample[],
  now: number,
  perMinute: number,
): RequestPace | undefined => {
  let minutes = 0
  let total = 0
  for (;;) {
    const end = now - minutes * minute
    const count = samples.filter(({ at }) => at > end - minute && at <= end).length
    if (count === 0 || count < perMinute) break
    total += count
    minutes += 1
  }
  return minutes > 0 ? { perMinute: Math.floor(total / minutes), minutes } : undefined
}

export const watchTokenSamples = (
  telemetry: TelemetryReader,
  store: ReturnType<typeof createStore<TokenSamples>>,
): (() => void) => {
  const record = (): void => {
    store.update((held) => recordTokenSamples(held, telemetry.getSnapshot(), Date.now()))
  }
  record()
  return telemetry.subscribe(record)
}
