import { writeChatOfferAnswered } from "@novadeck/core/agents/chat-offer"
import { tokenDay } from "@novadeck/core/agents/telemetry"
import { tokenHour } from "@novadeck/core/agents/token-history"
import type { ChatRequest } from "@novadeck/core/conversation"
import type { Backend } from "@novadeck/core/port"
import type { WorkspaceSeed } from "@novadeck/core/seed"
import type { AgentStatus, AgentUsage, TerminalMetadata } from "@novadeck/core/types"
import { hour, minute, second } from "@novadeck/core/units"

import { say, written, type DemoTranscript } from "./agents/transcripts"
import { demoTurns } from "./agents/turns"
import { createDemoAiProfiles, deepseekDemoProfile } from "./ai-profiles"
import { createDemoGraphify } from "./graphify"
import { maquetteNotifications } from "./inbox/fixtures"
import { demoBackend, withConversations, withInbox } from "./index"
import { createMockTerminal } from "./samples"
import { fixedIntro } from "./screen/terminal"
import { span, wrap } from "./screen/vt"
import { createDemoEngine } from "./terminals/engine"
import type { DemoTerminalSetup } from "./terminals/screens"
import { createDemoWorks, planFile, worksFromPlans } from "./works"

const projectId = "projet-kpi"
const directory = `~/projects/${projectId}`
const workspaceSessionId = "initial"
const target = { projectId, workspaceSessionId }
const context = `${projectId}/${workspaceSessionId}`
const question = "Valider l'insertion ?"
const codexResult = "Codex : 3 tests réussis"
const agents = [
  {
    name: "Import SQL KPI_PAG",
    program: "claude",
    lead: null,
    x: 40,
    y: 30,
    contextPercent: 68,
    usage: { input: 121_000, output: 38_000, cacheRead: 23_000 },
    lines: [
      "❯ analyse du fichier THEIA.csv",
      "✓ 14 colonnes reconnues",
      "◆ conversion des dates au format ISO",
      `? ${question}`,
    ],
  },
  {
    name: "Refonte du thème",
    program: "claude",
    profile: "deepseek",
    lead: 0,
    x: 420,
    y: 60,
    contextPercent: 41,
    usage: { input: 70_000, output: 18_000, cacheRead: 8_000 },
    lines: ["❯ lecture de themes.ts", "+ ajout du thème « mix »", "+ un accent par vue"],
  },
  {
    name: "Tests de l'adaptateur",
    program: "codex",
    lead: 0,
    x: 110,
    y: 320,
    contextPercent: 23,
    usage: { input: 38_000, output: 11_000, cacheRead: 5_000 },
    lines: ["❯ pnpm test runner-adapter", "✓ reprise après coupure", "✓ profils d'IA multiples"],
  },
  {
    name: "README animé",
    program: "agy",
    lead: 1,
    x: 500,
    y: 300,
    contextPercent: 55,
    usage: { input: 84_000, output: 26_000, cacheRead: 10_000 },
    lines: [
      "❯ génération de la bannière TDeck",
      "◆ section « Connexion multi-IA »",
      "◆ section « Graphify intégré »",
    ],
  },
] as const

const todayAt = (now: number, minutes: number): number => new Date(now).setHours(10, minutes, 0, 0)

const terminalsOf = (now: number): readonly TerminalMetadata[] => {
  const statuses: readonly AgentStatus[] = [
    { working: true, attention: { kind: "question", count: 1 } },
    { working: true },
    {
      working: false,
      reported: true,
      lastTurn: { outcome: "completed", reply: codexResult, at: todayAt(now, 19) },
    },
    { working: true },
  ]
  const shells = agents.map(({ program }, index) =>
    createMockTerminal(target, index + 1, directory, program),
  )
  return agents.map((agent, index) => ({
    ...shells[index]!,
    name: agent.name,
    process: agent.program,
    state: "running",
    agent: statuses[index]!,
    ledBy: agent.lead === null ? null : shells[agent.lead]!.id,
    ...("profile" in agent && { profile: agent.profile }),
  }))
}

const seedOf = (now: number, terminals: readonly TerminalMetadata[]): WorkspaceSeed => ({
  projects: [
    {
      id: projectId,
      name: projectId,
      directory,
      sessions: [
        {
          id: workspaceSessionId,
          name: "Session principale",
          terminals,
          windows: [],
          items: [],
          visitedAt: now,
          canvasLayout: {
            geometry: Object.fromEntries(
              terminals.map(({ id }, index) => {
                const { x, y } = agents[index]!
                return [id, { position: { x, y }, width: 300, height: 172 }]
              }),
            ),
          },
        },
      ],
    },
  ],
})

const transcriptOf = (terminal: TerminalMetadata, index: number, now: number): DemoTranscript => {
  const items = written(terminal.id, now, agents[index]!.lines.map(say))
  if (index !== 0) return { items, requests: [] }
  const request: ChatRequest = {
    id: "maquette-import",
    kind: "question",
    tool: "AskUserQuestion",
    subject: question,
    choices: [],
    subagent: false,
    answered: false,
    askedAt: now,
    dialog: {
      type: "questions",
      id: "maquette-import-dialog",
      chat: null,
      questions: [
        {
          id: "insert",
          header: null,
          question,
          multiSelect: false,
          text: false,
          options: [
            { id: "yes", label: "Valider", description: null },
            { id: "no", label: "Annuler", description: null },
          ],
        },
      ],
    },
  }
  return {
    items,
    requests: [request],
    outcomes: {
      [request.id]: (answer) => ({
        items: [],
        reply:
          answer.type === "questions" && answer.answers[0]?.options.includes("yes")
            ? "Insertion validée."
            : "Insertion annulée.",
      }),
    },
  }
}

// Replay cumulative counters on the same path the real agents use, with the shape of the
// maquette's 24 hourly bars. The final per-agent counts stay exactly as in the maquette.
const progressOf = (agent: number): number[] => {
  const bars = Array.from({ length: 24 }, (_, i) =>
    Math.round(6 + 24 * Math.abs(Math.sin(i * 0.45 + agent * 1.3)) * (i > 8 ? 1 : 0.35)),
  )
  const total = bars.reduce((sum, bar) => sum + bar, 0)
  let elapsed = 0
  return bars.map((bar) => (elapsed += bar) / total)
}

const reportsOf = (now: number, terminals: readonly TerminalMetadata[]) =>
  agents.map((agent, index) => {
    const limits: readonly (AgentUsage["limits"][number] & { fillsIn?: number })[] = [
      [
        { minutes: 300, used: 0.5, resetsAt: now + 8040 * second, fillsIn: 4 * hour },
        { minutes: 10_080, used: 0.38, resetsAt: now + 508_740 * second },
      ],
      [{ minutes: null, used: 0.32, resetsAt: null, scope: "credit" }],
      [{ minutes: 300, used: 0.22, resetsAt: now + 13_200 * second }],
      [
        {
          minutes: 1440,
          used: 0.61,
          resetsAt: now + 44_340 * second,
          scope: "Gemini",
          fillsIn: 250 * minute,
        },
      ],
    ][index]!
    const progress = progressOf(index)
    const { input, output, cacheRead } = agent.usage
    const report = (bucket: number, minutesBefore: number): AgentUsage => {
      const fraction = progress[bucket] ?? 0
      return {
        program: agent.program,
        ...("profile" in agent && { profile: agent.profile }),
        context: { occupied: agent.contextPercent * 2000, capacity: 200_000 },
        usage: {
          input: Math.round(input * fraction),
          output: Math.round(output * fraction),
          cacheRead: Math.round(cacheRead * fraction),
        },
        dailyUsage: { day: tokenDay(now), usage: agent.usage },
        tokenSampleAt: tokenHour(now) - (23 - Math.max(bucket, 0)) * hour,
        limits: limits.map(({ fillsIn, used, ...limit }) => ({
          ...limit,
          used: fillsIn ? used - ((1 - used) * minutesBefore * minute) / fillsIn : used,
        })),
        model: ["Opus 5.5", "deepseek-flash", "gpt-6-astra", "gemini-4-neon"][index]!,
        effort: null,
      }
    }
    return { id: terminals[index]!.id, report }
  })

const recentPaths = ["theme/mix.css", "import_theia.py", "theme/themes.ts", "README.md"]

const projectWorks = (seed: WorkspaceSeed, now: number) => {
  const [work] = worksFromPlans(
    seed,
    [
      {
        project: projectId,
        terminal: null,
        branch: "main",
        minutesAgo: 0,
        files: recentPaths.map((path) => planFile(path, 1, 0)),
      },
    ],
    now,
  )
  return createDemoWorks([
    {
      ...work!,
      root: directory,
      files: work!.files.map((file, index) => ({
        ...file,
        changedAt: todayAt(now, [22, 21, 20, 17][index]!),
      })),
    },
  ])
}

const seedMaquettePreferences = (): void => {
  try {
    if (typeof localStorage === "undefined") return
    const key = "novadeck.preferences"
    const raw = localStorage.getItem(key)
    const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
    if (
      parsed.dailyTokenBudget !== undefined &&
      parsed.pinnedSkills !== undefined &&
      parsed.appearance !== undefined
    )
      return
    localStorage.setItem(
      key,
      JSON.stringify({
        ...parsed,
        ...(parsed.appearance === undefined && {
          appearance: { theme: "bento", scheme: "system", followView: true },
        }),
        ...(parsed.dailyTokenBudget === undefined && { dailyTokenBudget: 1_000_000 }),
        ...(parsed.pinnedSkills === undefined && {
          pinnedSkills: ["ponytail", "review", "import-sql", "caveman"],
        }),
      }),
    )
  } catch {
    /* Ignore when storage is unavailable. */
  }
}

export const maquetteDemo = (setup?: DemoTerminalSetup, turns = demoTurns()): Backend => {
  seedMaquettePreferences()
  // The maquette has no Agent chat offer: its card would cover the Notifications corner.
  writeChatOfferAnswered(true)
  const now = Date.now()
  const terminals = terminalsOf(now)
  const seed = seedOf(now, terminals)
  const transcripts = Object.fromEntries(
    terminals.map((terminal, i) => [
      `${projectId}/${String(i + 1).padStart(2, "0")}`,
      transcriptOf(terminal, i, now),
    ]),
  )
  const intros = new Map(
    terminals.map(({ id }, index) => [
      id,
      fixedIntro(agents[index]!.lines.map((line) => (width) => wrap([span(line)], width))),
    ]),
  )
  const shell = demoBackend(createDemoEngine(), {
    seed,
    terminals: { ...setup, introOf: (terminal) => intros.get(terminal.id) },
  })
  const codex = terminals[2]!
  const backend = withInbox(
    withConversations(shell, transcripts, turns),
    turns,
    maquetteNotifications(target, codex, todayAt(now, 19)),
  )
  const reports = reportsOf(now, terminals)
  const initial = Object.fromEntries(reports.map(({ id, report }) => [id, report(-1, 1)]))
  turns.telemetry.update(() => ({ [context]: initial }))
  const publish = (bucket: number, minutesBefore: number): void => {
    const held = turns.telemetry.getSnapshot()
    const current = held[context]
    if (!current) return
    const next = { ...current }
    for (const { id, report } of reports) {
      if (current[id] !== initial[id]) continue
      next[id] = initial[id] = report(bucket, minutesBefore)
    }
    turns.telemetry.update(() => ({ ...held, [context]: next }))
  }
  let replayed = false
  return {
    ...backend,
    works: projectWorks(seed, now),
    aiProfiles: createDemoAiProfiles([deepseekDemoProfile]),
    graphify: createDemoGraphify({
      connected: true,
      impactOf: (files) => {
        const affected = files.filter((path) => recentPaths.slice(0, 3).includes(path))
        return {
          files: affected.length,
          tests: affected.filter((path) => path !== "theme/mix.css").length,
        }
      },
    }),
    start: (sink) => {
      const stop = backend.start?.(sink)
      const tokens = setTimeout(() => {
        if (replayed) return
        replayed = true
        for (let bucket = 0; bucket < 24; bucket++) publish(bucket, 1)
      }, 0)
      // QuotaUsageProvider keeps one reading per 30 s. The week and the Codex window
      // stay flat while the 5 h and daily windows rise at their respective rates.
      const quotas = [0.5, 0].map((before, index) =>
        setTimeout(() => publish(23, before), (index + 1) * 30 * second),
      )
      return () => {
        clearTimeout(tokens)
        quotas.forEach(clearTimeout)
        stop?.()
      }
    },
  }
}
