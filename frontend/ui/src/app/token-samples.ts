import type { Telemetry, TelemetryReader } from "@novadeck/core/agents/telemetry"
import type { createStore } from "@novadeck/core/store"
import type { AgentUsage } from "@novadeck/core/types"
import { minute } from "@novadeck/core/units"

// Telemetry holds a session's running totals. A sample is what an agent spent
// between two reports, which is not a request: one report may cover several, and several may
// cover one. `requests` is how many, only where the harness counts them. `input` is the prompt the model
// had not read before, cache writes included: harnesses differ in which of the two they
// report it under. What it reread from its cache is left out.
export type TokenSample = {
  readonly at: number
  readonly input: number
  readonly output: number
  readonly requests?: number
}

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
      const requests =
        usage.requests !== undefined && before.usage.requests !== undefined
          ? Math.max(0, usage.requests - before.usage.requests)
          : undefined
      const recent = before.samples.filter(({ at }) => at > now - keptFor)
      next.set(id, {
        usage,
        samples:
          input > 0 || output > 0 || requests
            ? [
                ...recent,
                {
                  // A request counted before its tokens keeps the time of the ones before it.
                  at:
                    usage.tokenSampleAt === before.usage.tokenSampleAt
                      ? now
                      : (usage.tokenSampleAt ?? now),
                  input,
                  output,
                  ...(requests !== undefined && { requests }),
                },
              ].slice(-keptAtMost)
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
    const count = samples.reduce(
      (sum, { at, requests }) => (at > end - minute && at <= end ? sum + (requests ?? 0) : sum),
      0,
    )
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
