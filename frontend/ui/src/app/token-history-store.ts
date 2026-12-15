import type { Telemetry, TelemetryReader } from "@novadeck/core/agents/telemetry"
import {
  emptyTokenHistory,
  recordTokens,
  type TokenBucket,
  type TokenHistory,
  type TokenReading,
} from "@novadeck/core/agents/token-history"
import {
  billingModel,
  hasSubscriptionWindow,
  profileChannel,
} from "@novadeck/core/agents/token-prices"
import type { AiProfileView } from "@novadeck/core/desktop/ai-profiles"
import { createStore, type Store } from "@novadeck/core/store"
import { isAgentProgram } from "@novadeck/core/terminals/process"
import { tokenUsageFields } from "@novadeck/core/tokens"
import type { Workspace } from "@novadeck/core/types"

const storageKey = "novadeck.token-history.v1"

const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)

const count = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0

const isBucket = (value: unknown): value is TokenBucket =>
  object(value) &&
  count(value.at) &&
  typeof value.source === "string" &&
  (!value.billing ||
    (object(value.billing) &&
      typeof value.billing.terminal === "string" &&
      typeof value.billing.subscription === "boolean" &&
      (value.billing.model === undefined || typeof value.billing.model === "string") &&
      (value.billing.channel === undefined ||
        value.billing.channel === "direct" ||
        value.billing.channel === "ollama"))) &&
  (value.firstSample === undefined || count(value.firstSample)) &&
  (value.lastSample === undefined || count(value.lastSample)) &&
  object(value.usage) &&
  Object.entries(value.usage).every(
    ([field, measured]) => tokenUsageFields.some((key) => key === field) && count(measured),
  )

const isReading = (value: unknown): value is TokenReading =>
  isBucket(value) &&
  "id" in value &&
  typeof value.id === "string" &&
  (!("run" in value) || count(value.run))

const readStored = (raw: string | null): TokenHistory => {
  try {
    const saved: unknown = JSON.parse(raw ?? "null")
    if (!object(saved)) return emptyTokenHistory
    return {
      buckets: Array.isArray(saved.buckets) ? saved.buckets.filter(isBucket) : [],
      readings: Array.isArray(saved.readings) ? saved.readings.filter(isReading) : [],
    }
  } catch {
    return emptyTokenHistory
  }
}

const readingsOf = (
  telemetry: Telemetry,
  workspace: Workspace,
  at: number,
  profiles: readonly AiProfileView[],
): TokenReading[] => {
  const readings: TokenReading[] = []
  for (const project of workspace.projects) {
    for (const session of project.history) {
      const reports = telemetry[`${project.id}/${session.id}`]
      if (!reports) continue
      for (const terminal of session.state.roster.terminals) {
        const report = reports[terminal.id]
        if (!report?.usage) continue
        const profile = terminal.profile ?? report.profile
        const program = report.program ?? terminal.process
        if (!profile && !isAgentProgram(program)) continue
        const configured = profiles.find(({ id }) => id === profile)
        const model = report.tokenModel ?? report.model
        const channel =
          profile === undefined ? "direct" : configured && profileChannel(configured.provider)
        readings.push({
          id: terminal.id,
          source: profile === undefined ? program : `profile/${profile}`,
          at: report.tokenSampleAt ?? at,
          usage: report.usage,
          billing: {
            terminal: terminal.id,
            ...(model && { model: billingModel(model) }),
            ...(channel && { channel }),
            subscription: configured?.subscription === true || hasSubscriptionWindow(report),
          },
          ...(report.tokenRun !== undefined && { run: report.tokenRun }),
        })
      }
    }
  }
  return readings
}

const sameReadings = (before: readonly TokenReading[], after: readonly TokenReading[]): boolean =>
  before.length === after.length &&
  before.every(({ id, source, run, usage }, index) => {
    const reading = after[index]!
    return (
      id === reading.id &&
      source === reading.source &&
      run === reading.run &&
      tokenUsageFields.every((field) => usage[field] === reading.usage[field])
    )
  })

export const createTokenHistory = (demo: boolean) => {
  let persistent = !demo
  let raw: string | null = null
  let saved = emptyTokenHistory
  const read = (): TokenHistory => {
    if (!persistent) return saved
    try {
      const latest = localStorage.getItem(storageKey)
      if (latest !== raw) {
        raw = latest
        saved = readStored(latest)
      }
    } catch {
      persistent = false
    }
    return saved
  }
  const store = createStore(read().buckets)
  const sync = ({ key }: StorageEvent): void => {
    if (key === storageKey || key === null) store.update(() => read().buckets)
  }
  const start = (
    telemetry: TelemetryReader,
    workspace: Store<Workspace>,
    profiles: () => readonly AiProfileView[] = () => [],
  ): (() => void) => {
    let active = true
    let previous: Telemetry | undefined
    let lastReadings: readonly TokenReading[] = []
    const observe = (baseline = false): void => {
      const snapshot = telemetry.getSnapshot()
      if (snapshot === previous) return
      previous = snapshot
      const now = Date.now()
      const readings = readingsOf(snapshot, workspace.getSnapshot(), now, profiles())
      if (!baseline && sameReadings(lastReadings, readings)) return
      lastReadings = readings
      const record = (): void => {
        if (!active) return
        const before = read()
        saved = recordTokens(before, readings, now, baseline)
        if (persistent && saved !== before) {
          try {
            raw = JSON.stringify(saved)
            localStorage.setItem(storageKey, raw)
          } catch {
            persistent = false
          }
        }
        store.update(() => saved.buckets)
      }
      if (persistent && navigator.locks)
        void navigator.locks.request(storageKey, record).catch(record)
      else record()
    }
    const stop = telemetry.subscribe(observe)
    if (!demo) window.addEventListener("storage", sync)
    observe(true)
    return () => {
      active = false
      stop()
      if (!demo) window.removeEventListener("storage", sync)
    }
  }
  return { store, start }
}
