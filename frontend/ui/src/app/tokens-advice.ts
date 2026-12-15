export type AlertSeverity = "warning" | "critical"

export type OveruseKind =
  | "io-ratio"
  | "large-input"
  | "loop"
  | "context-high"
  | "low-cache"
  | "budget-pace"

export type OveruseAlert = {
  readonly kind: OveruseKind
  readonly severity: AlertSeverity
  readonly title: string
  readonly detail: string
}

export type AdviceKind =
  | "downgrade-model"
  | "upgrade-model"
  | "clear-session"
  | "off-peak"
  | "avoid-full-pages"

export type TaskProfile = "coding" | "reading" | "research" | "summary" | "small-fix" | "other"

export type AdviceThresholds = {
  readonly ioRatio: number
  readonly largeInputTokens: number
  readonly loopRpm: number
  readonly loopMinutes: number
  readonly contextShare: number
  readonly cacheShare: number
  readonly longSessionTokens: number
  readonly budgetShare: number
  readonly dayProgress: number
  readonly repeatedFailures: number
  readonly lowOutputTokens: number
}

export const defaultAdviceThresholds: AdviceThresholds = {
  ioRatio: 100,
  largeInputTokens: 100_000,
  loopRpm: 3,
  loopMinutes: 5,
  contextShare: 0.8,
  cacheShare: 0.5,
  longSessionTokens: 50_000,
  budgetShare: 0.5,
  dayProgress: 0.5,
  repeatedFailures: 3,
  lowOutputTokens: 400,
}

export type RequestSample = {
  readonly input: number
  readonly output: number
  // How many requests it covers, where known.
  readonly requests?: number
}

export type AgentTokenSnapshot = {
  readonly agentId: string
  readonly model: string
  readonly provider?: string
  readonly taskProfile?: TaskProfile
  readonly taskChanged?: boolean
  readonly requests: readonly RequestSample[]
  readonly cacheRead?: number
  readonly totalInput?: number
  readonly contextShare?: number | null
  readonly requestsPerMinute?: number
  readonly highRateMinutes?: number
  readonly failures?: number
  // What fills the context: an estimate in Antigravity.
  readonly contextTokens?: number
  // In the budget's own unit, tokens.
  readonly dayUsed?: number
  readonly dailyBudget?: number | null
  readonly dayProgress?: number
  readonly bulkBatch?: boolean
}

export type ModelCostEstimate = {
  readonly model: string
  readonly estimatedCost: number
  readonly currency: "USD" | "EUR"
}

export type AdviceSaving = {
  readonly amount: number
  readonly currency: "USD" | "EUR"
  readonly percent: number
  readonly formula: string
}

export type TokenAdvice = {
  readonly kind: AdviceKind
  readonly title: string
  readonly detail: string
  readonly targetModel?: string
  readonly saving: AdviceSaving | null
}

const lightTasks = new Set<TaskProfile>(["reading", "research", "summary", "small-fix"])

const downgradeTargets: Readonly<Record<string, string>> = {
  opus: "sonnet",
  "claude-opus-5-5": "claude-sonnet-5-5",
  "claude-opus-5": "claude-sonnet-5",
  "claude-opus-4-6": "claude-sonnet-4-6",
  "claude-opus-4-6-thinking": "claude-sonnet-4-6",
  "gpt-6.2-sol": "gpt-6.1-terra",
}

const upgradeTargets: Readonly<Record<string, string>> = {
  haiku: "sonnet",
  sonnet: "opus",
  "gpt-6.1-terra": "gpt-6.2-sol",
  "gpt-6.1-luna": "gpt-6.1-terra",
}

export const downgradeModel = (model: string): string | undefined =>
  Object.hasOwn(downgradeTargets, model) ? downgradeTargets[model] : undefined

const researchFlashModel = "deepseek-flash"

// One sample may cover several requests, so the ratio is read over all of them together.
const isHighIo = (samples: readonly RequestSample[], ratioThreshold: number): boolean => {
  const input = samples.reduce((sum, sample) => sum + sample.input, 0)
  const output = samples.reduce((sum, sample) => sum + sample.output, 0)
  return output > 0 && input / output > ratioThreshold
}

const averageOutput = (requests: readonly RequestSample[]): number | null => {
  if (requests.some((sample) => sample.requests === undefined)) return null
  const count = requests.reduce((sum, sample) => sum + (sample.requests ?? 0), 0)
  return count > 0 ? requests.reduce((sum, { output }) => sum + output, 0) / count : null
}

/** Detects the six P8-E overuse situations from measured usage and configurable thresholds. */
export const detectOveruse = (
  snapshot: AgentTokenSnapshot,
  thresholds: AdviceThresholds = defaultAdviceThresholds,
): readonly OveruseAlert[] => {
  const alerts: OveruseAlert[] = []

  if (isHighIo(snapshot.requests, thresholds.ioRatio)) {
    alerts.push({
      kind: "io-ratio",
      severity: "warning",
      title: `Rapport entrée/sortie > ${thresholds.ioRatio}:1`,
      detail:
        "Beaucoup de texte nouveau lu (hors cache) pour peu de réponse, sur les derniers relevés.",
    })
  }

  const contextTokens = snapshot.contextTokens ?? 0
  if (contextTokens > thresholds.largeInputTokens) {
    alerts.push({
      kind: "large-input",
      severity: contextTokens > thresholds.largeInputTokens * 2 ? "critical" : "warning",
      title: "Contexte très volumineux",
      detail: `Contexte occupé : environ ${contextTokens.toLocaleString("fr-FR")} jetons (seuil ${thresholds.largeInputTokens.toLocaleString("fr-FR")}).`,
    })
  }

  if (
    snapshot.requestsPerMinute !== undefined &&
    snapshot.highRateMinutes !== undefined &&
    snapshot.requestsPerMinute >= thresholds.loopRpm &&
    snapshot.highRateMinutes >= thresholds.loopMinutes
  ) {
    alerts.push({
      kind: "loop",
      severity: "critical",
      title: "Boucle probable",
      detail: `${snapshot.requestsPerMinute} req/min pendant ${snapshot.highRateMinutes} min sur le même agent.`,
    })
  }

  if (
    snapshot.contextShare !== undefined &&
    snapshot.contextShare !== null &&
    snapshot.contextShare > thresholds.contextShare
  ) {
    alerts.push({
      kind: "context-high",
      severity: snapshot.contextShare >= 0.9 ? "critical" : "warning",
      title: "Contexte presque plein",
      detail: `Contexte à ${Math.round(snapshot.contextShare * 100)} % (seuil ${Math.round(thresholds.contextShare * 100)} %).`,
    })
  }

  if (
    snapshot.cacheRead !== undefined &&
    snapshot.totalInput !== undefined &&
    snapshot.totalInput >= thresholds.longSessionTokens
  ) {
    const total = snapshot.cacheRead + snapshot.totalInput
    const share = total > 0 ? snapshot.cacheRead / total : 0
    if (share < thresholds.cacheShare) {
      alerts.push({
        kind: "low-cache",
        severity: "warning",
        title: "Part du cache faible",
        detail: `Cache à ${Math.round(share * 100)} % sur une longue session (< ${Math.round(thresholds.cacheShare * 100)} %).`,
      })
    }
  }

  if (
    snapshot.dailyBudget !== undefined &&
    snapshot.dailyBudget !== null &&
    snapshot.dailyBudget > 0 &&
    snapshot.dayUsed !== undefined &&
    snapshot.dayProgress !== undefined &&
    snapshot.dayUsed >= snapshot.dailyBudget * thresholds.budgetShare &&
    snapshot.dayProgress < thresholds.dayProgress
  ) {
    alerts.push({
      kind: "budget-pace",
      severity: "critical",
      title: "Budget du jour entamé trop vite",
      detail: `${Math.round((snapshot.dayUsed / snapshot.dailyBudget) * 100)} % du budget atteint avant ${Math.round(thresholds.dayProgress * 100)} % de la journée.`,
    })
  }

  return alerts
}

const computeSaving = (
  currentModel: string,
  targetModel: string,
  costs: readonly ModelCostEstimate[],
): AdviceSaving | null => {
  const from = costs.find(({ model }) => model === currentModel)
  const to = costs.find(({ model }) => model === targetModel)
  if (!from || !to || from.currency !== to.currency) return null
  const { estimatedCost: current, currency } = from
  const { estimatedCost: target } = to
  if (current <= 0 || target >= current) return null
  const sign = currency === "EUR" ? "€" : "$"
  const amount = Number((current - target).toFixed(4))
  const percent = Math.round(((current - target) / current) * 100)
  return {
    amount,
    currency,
    percent,
    formula: `${current.toFixed(2)} ${sign} (${currentModel}) - ${target.toFixed(2)} ${sign} (${targetModel}) = -${amount.toFixed(2)} ${sign} (-${percent} %)`,
  }
}

const pickDowngradeTarget = (snapshot: AgentTokenSnapshot): string | undefined => {
  if (snapshot.taskProfile === "research" && snapshot.model !== researchFlashModel) {
    return researchFlashModel
  }
  return downgradeModel(snapshot.model)
}

/** Suggests model or workflow adjustments without ever applying them automatically. */
export const suggestAdvice = (
  snapshot: AgentTokenSnapshot,
  costs: readonly ModelCostEstimate[] = [],
  thresholds: AdviceThresholds = defaultAdviceThresholds,
): readonly TokenAdvice[] => {
  const advice: TokenAdvice[] = []
  const avgOut = averageOutput(snapshot.requests)
  const lowOutput = avgOut !== null && avgOut <= thresholds.lowOutputTokens
  const lightTask = snapshot.taskProfile !== undefined && lightTasks.has(snapshot.taskProfile)

  if (lightTask || lowOutput) {
    const target = pickDowngradeTarget(snapshot)
    if (target && target !== snapshot.model) {
      advice.push({
        kind: "downgrade-model",
        title: `Passer sur ${target}`,
        detail: "Tâche peu gourmande (lecture, recherche, résumé ou faible sortie).",
        targetModel: target,
        saving: computeSaving(snapshot.model, target, costs),
      })
    }
  }

  if ((snapshot.failures ?? 0) >= thresholds.repeatedFailures) {
    const target = upgradeTargets[snapshot.model]
    if (target) {
      advice.push({
        kind: "upgrade-model",
        title: `Monter vers ${target}`,
        detail: `${snapshot.failures} échecs répétés sur la même tâche.`,
        targetModel: target,
        saving: null,
      })
    }
  }

  if (
    snapshot.contextShare !== undefined &&
    snapshot.contextShare !== null &&
    snapshot.contextShare > thresholds.contextShare &&
    snapshot.taskChanged
  ) {
    advice.push({
      kind: "clear-session",
      title: "Démarrer une session neuve (/clear)",
      detail: "Le contexte est chargé et la tâche a changé.",
      saving: null,
    })
  }

  if (snapshot.bulkBatch && (snapshot.provider === "deepseek" || snapshot.provider === "ollama")) {
    advice.push({
      kind: "off-peak",
      title: "Planifier en heures creuses",
      detail: `Les gros lots sur ${snapshot.provider} coûtent moins cher en heures creuses.`,
      saving: null,
    })
  }

  if (isHighIo(snapshot.requests, thresholds.ioRatio)) {
    advice.push({
      kind: "avoid-full-pages",
      title: "Éviter la lecture de pages entières",
      detail:
        "Le rapport entrée/sortie s'envole : cibler des extraits plutôt que des pages complètes.",
      saving: null,
    })
  }

  return advice
}
