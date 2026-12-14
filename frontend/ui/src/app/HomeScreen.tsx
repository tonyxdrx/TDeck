import { dailyTokenTotal, noTelemetry, tokenDay } from "@novadeck/core/agents/telemetry"
import type { AiProfileView } from "@novadeck/core/desktop/ai-profiles"
import { harnesses, isAgentName, type AgentName } from "@novadeck/core/harnesses"
import type { HistoryState } from "@novadeck/core/history"
import { noInbox } from "@novadeck/core/inbox"
import type { AgentConnection } from "@novadeck/core/port"
import { activeProject } from "@novadeck/core/state"
import { createStore } from "@novadeck/core/store"
import type { CSSProperties } from "react"
import { useEffect, useMemo, useState } from "react"

import { readLead, teamCommand, teamPresets } from "../shell/teams"
import { useNow } from "../shell/useNow"
import { distributeCharge } from "./charge"
import { ChargeTile } from "./ChargeTile"
import { useUiState, useWorkspaceServices, useWorkspaceState } from "./controller/context"
import { useStoreSelector } from "./controller/useStoreSelector"
import { copyOf, noWorks, sameWorks } from "./files-feed"
import {
  agentCssToken,
  deriveDayFeed,
  deriveRecentFiles,
  deriveSuggestion,
  formatHomeDate,
  selectWaitingAgents,
} from "./home-state"
import { useProfileTokenCost } from "./ProfileTokenCost"
import { tokenRows, type TokenSeat } from "./quota-tokens"
import {
  useAutomaticExchangeRate,
  useQuotaHistory,
  useQuotaUsage,
  useTokenHistory,
  useTokenSamples,
} from "./QuotaUsageProvider"
import { currentState, sameItems } from "./selectors"
import type { SkillItem, SkillUsageReport } from "./skills-tile"
import { SkillsTile } from "./SkillsTile"
import { TokensTile } from "./TokensTile"

import "./home-screen.css"

const noHistory = createStore<HistoryState>({ rows: [] })
const noAgents = createStore<readonly AgentConnection[]>([])
const noTelemetryStore = createStore(noTelemetry)

const ProfileLaunchButton = ({
  profile,
  onLaunch,
}: {
  readonly profile: AiProfileView
  readonly onLaunch: () => void
}): React.JSX.Element => {
  const { text, title } = useProfileTokenCost(profile)
  return (
    <button
      type="button"
      className="home-bento-launch-btn home-bento-profile-btn"
      aria-label={profile.name}
      title={title === undefined ? text : `${text}\n${title}`}
      onClick={onLaunch}
    >
      <span>{profile.name}</span>
    </button>
  )
}

const nextMidnight = (now: number): number => {
  const next = new Date(now)
  next.setHours(24, 0, 0, 0)
  return next.getTime()
}

export const HomeScreen = (): React.JSX.Element => {
  const { backend, commands, navigation } = useWorkspaceServices()
  const projectId = useWorkspaceState((workspace) => workspace.activeProjectId)
  const projectDirectory = useWorkspaceState((workspace) => activeProject(workspace)?.directory)
  const workspaceSessionId = useWorkspaceState(
    (workspace) => activeProject(workspace)?.activeSessionId ?? "initial",
  )
  const terminals = useWorkspaceState(
    (workspace) => currentState(workspace).roster.terminals,
    sameItems,
  )
  const projects = useWorkspaceState((workspace) => workspace.projects)
  const { accounts } = useQuotaUsage()
  const quotaHistory = useQuotaHistory()
  const tokenBuckets = useTokenHistory()
  const tokenSamples = useTokenSamples()
  const automaticRate = useAutomaticExchangeRate()
  const chargeNow = useNow(1000)
  const [capable, setCapable] = useState<Readonly<Record<AgentName, boolean>>>({
    claude: true,
    codex: true,
    agy: true,
  })
  const aiProfiles = useUiState((state) => state.aiProfiles)
  const prices = useUiState((state) => state.preferences.tokenPrices)
  const manualRate = useUiState((state) => state.preferences.manualExchangeRate)
  const greetingName = useUiState((state) => state.preferences.greetingName)
  const inboxRows = useStoreSelector((backend.inbox ?? noInbox).state, (state) => state.items)
  const works = useStoreSelector(backend.works?.state ?? noWorks, (state) => state.works, sameWorks)
  const historyRows = useStoreSelector(backend.history?.state ?? noHistory, (state) => state.rows)
  const agentConnections = useStoreSelector(backend.agents?.state ?? noAgents, (state) => state)
  const tokenSeats: readonly TokenSeat[] = projects.flatMap((project) =>
    project.history.flatMap((session) =>
      session.state.roster.terminals.map((terminal) => ({
        context: `${project.id}/${session.id}`,
        terminal,
      })),
    ),
  )
  const tokenUsageRows = useStoreSelector(backend.telemetry ?? noTelemetryStore, (telemetry) =>
    tokenRows(tokenSeats, telemetry),
  )
  const tokenBudget = useUiState((state) => state.preferences.dailyTokenBudget)
  const dayTokens = useStoreSelector(backend.telemetry ?? noTelemetryStore, (telemetry) =>
    dailyTokenTotal(telemetry, tokenDay(chargeNow)),
  )
  const openAgents = projects.flatMap((project) =>
    project.history.flatMap((session) =>
      session.state.roster.terminals.flatMap((terminal) => {
        if (terminal.profile) return []
        const agent = terminal.state === "sleeping" ? terminal.agent : terminal.process
        return isAgentName(agent) ? [{ agent }] : []
      }),
    ),
  )
  const charge = distributeCharge(
    harnesses.map(({ id }) => ({
      agent: id,
      capable: capable[id],
      available: agentConnections.some(
        (connection) => connection.agent === id && connection.available,
      ),
    })),
    accounts,
    quotaHistory,
    openAgents,
    chargeNow,
    undefined,
  )

  // The day the screen shows, read again at midnight so the date and feed move on.
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setTimeout(() => setNow(Date.now()), nextMidnight(now) - Date.now() + 50)
    return () => clearTimeout(timer)
  }, [now])
  const today = formatHomeDate(now)
  const [fileError, setFileError] = useState<string | null>(null)
  const [leadError, setLeadError] = useState<string | null>(null)
  const [skills, setSkills] = useState<readonly SkillItem[] | null>(null)
  const [skillUsage, setSkillUsage] = useState<SkillUsageReport | null>(null)
  const [skillsError, setSkillsError] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    void backend
      .skills?.(projectId)
      .then((found) => {
        if (active) setSkills(found)
      })
      .catch(() => {
        if (active) setSkills(null)
      })
    void backend
      .skillUsage?.(projectId)
      .then((found) => {
        if (active) setSkillUsage(found)
      })
      .catch(() => {
        if (active) setSkillUsage(null)
      })
    return () => {
      active = false
    }
  }, [backend, projectId])
  const waiting = useMemo(() => selectWaitingAgents(inboxRows, projectId), [inboxRows, projectId])
  const active = terminals.find(({ id }) => id === waiting.primary?.terminalId)
  const showCursor = active?.state === "running" && active.agent?.working
  const recentFiles = useMemo(
    () => deriveRecentFiles(works, terminals, projectId, projectDirectory, now),
    [works, terminals, projectId, projectDirectory, now],
  )
  const suggestion = useMemo(
    () => deriveSuggestion(terminals, inboxRows, recentFiles, projectId, now),
    [terminals, inboxRows, recentFiles, projectId, now],
  )
  const dayFeed = useMemo(
    () => deriveDayFeed(terminals, inboxRows, works, historyRows, projectId, now),
    [terminals, inboxRows, works, historyRows, projectId, now],
  )

  const openTerminalInFocus = (terminalId: string): void => {
    commands.reveal(terminalId)
    commands.openFocus(terminalId)
    navigation.go({ screen: "workspace", view: "focus", terminal: terminalId })
  }

  const canOpenFile = backend.companions?.openInProject !== undefined
  const openRecentFile = (path: string): void => {
    if (!canOpenFile) return
    setFileError(null)
    void commands
      .openProjectFile(path, {
        preview: true,
        copy: copyOf(works, projectId, path),
      })
      .catch(() => {
        setFileError(`Impossible d'ouvrir ${path}`)
      })
  }

  const primaryTeam = teamPresets[0]!
  const canLaunchAgent = (id: string): boolean => {
    if (agentConnections.length === 0) return true
    const entry = agentConnections.find((item) => item.agent === id)
    return entry ? entry.available : true
  }

  return (
    <section
      className="home-bento min-w-0 flex-1 overflow-y-auto p-3.5 flex flex-col gap-3"
      data-workspace-area
      aria-labelledby="home-title"
    >
      <header className="flex items-end justify-between gap-4 px-1">
        <div className="flex flex-col gap-0.5">
          <span className="home-bento-date">{today}</span>
          <h1 id="home-title" className="home-bento-title">
            {greetingName ? `Bonjour ${greetingName}` : "Bonjour"}
          </h1>
        </div>
        {waiting.count > 0 && (
          <span className="home-bento-waiting">
            {waiting.count === 1
              ? "1 agent attend ta réponse"
              : `${waiting.count} agents attendent ta réponse`}
          </span>
        )}
      </header>

      <div className="home-bento-grid enter">
        <SkillsTile
          skills={skills}
          usage={skillUsage}
          open={(skill) => {
            if (!skills?.some(({ path }) => path === skill.path)) return
            setSkillsError(null)
            void commands
              .openProjectFile(skill.path, { skillCatalogue: skills })
              .catch(() => setSkillsError("Impossible d'ouvrir cette skill."))
          }}
        />
        {skillsError && <p role="alert">{skillsError}</p>}
        <ChargeTile
          result={charge}
          onCapability={(agent, value) => setCapable((before) => ({ ...before, [agent]: value }))}
        />
        <TokensTile
          rows={tokenUsageRows}
          buckets={tokenBuckets}
          prices={prices ?? []}
          rate={manualRate ?? automaticRate}
          now={chargeNow}
          samples={tokenSamples}
          dayTokens={dayTokens}
          dayBudget={tokenBudget}
          onApplyAdvice={(terminalId, advice) => {
            if (advice.targetModel) {
              const row = tokenUsageRows.find((entry) => entry.id === terminalId)
              const program = row?.usage?.program
              if (program === "claude" || program === "agy") {
                backend.typeInto?.(
                  { projectId, workspaceSessionId, terminalId },
                  `/model ${advice.targetModel}`,
                )
              }
            }
            openTerminalInFocus(terminalId)
          }}
        />
        {waiting.primary && (
          <article
            className="home-bento-tile home-bento-resume lift flex flex-col gap-3"
            style={{ "--tile-accent": agentCssToken(waiting.primary.agent) } as CSSProperties}
            aria-label="Reprendre"
          >
            <div className="flex items-center gap-2">
              <span className="home-bento-agent-pill">{waiting.primary.agentLabel}</span>
              <span className="status-dot is-live" aria-hidden="true" />
              <span className="home-bento-status">attend ta réponse</span>
            </div>
            <h2 className="home-bento-resume-title">{waiting.primary.title}</h2>
            <pre className="home-bento-excerpt flex-1 overflow-hidden">
              <span className={showCursor && waiting.primary.excerpt ? "has-cursor" : undefined}>
                {waiting.primary.excerpt}
              </span>
            </pre>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="home-bento-btn-primary halo"
                onClick={() => openTerminalInFocus(waiting.primary!.terminalId)}
              >
                Reprendre en Focus
              </button>
              {waiting.primary.quickApprove && backend.inbox && (
                <button
                  type="button"
                  className="home-bento-btn-secondary"
                  onClick={() =>
                    backend.inbox!.answer(waiting.primary!.rowId, waiting.primary!.quickApprove!)
                  }
                >
                  Valider sans ouvrir
                </button>
              )}
            </div>
          </article>
        )}

        <article className="home-bento-tile home-bento-launch lift flex flex-col gap-2">
          <h2 className="home-bento-heading-launch">Lancer</h2>
          <div className="home-bento-launch-grid">
            {harnesses
              .filter((harness) => canLaunchAgent(harness.id))
              .map((harness) => (
                <button
                  key={harness.id}
                  type="button"
                  className="home-bento-launch-btn"
                  onClick={() => commands.add({ title: harness.shortName, command: harness.id })}
                >
                  {harness.shortName}
                </button>
              ))}
            {canLaunchAgent("claude") &&
              aiProfiles.map((profile) => (
                <ProfileLaunchButton
                  key={profile.id}
                  profile={profile}
                  onLaunch={() =>
                    commands.add({
                      title: `Claude · ${profile.name}`,
                      command: "claude",
                      profile: profile.id,
                    })
                  }
                />
              ))}
            {canLaunchAgent(readLead().agent) && (
              <button
                type="button"
                className="home-bento-launch-btn"
                onClick={() => {
                  const lead = readLead()
                  void (async () => {
                    const models = (await backend.agentModels?.(lead.agent).catch(() => [])) ?? []
                    if (
                      (lead.model && !models.some(({ id }) => id === lead.model)) ||
                      (lead.profile && !aiProfiles.some(({ id }) => id === lead.profile))
                    ) {
                      setLeadError(
                        "Le modèle ou le profil du chef n'est plus disponible. Choisis-en un dans le menu Équipe.",
                      )
                      return
                    }
                    setLeadError(null)
                    const checked = {
                      ...lead,
                      model: models.some(({ id }) => id === lead.model) ? lead.model : "",
                      profile: aiProfiles.some(({ id }) => id === lead.profile) ? lead.profile : "",
                    }
                    commands.add({
                      title: primaryTeam.title,
                      command: teamCommand(primaryTeam, aiProfiles, checked),
                      ...(checked.agent === "claude" && checked.profile
                        ? { profile: checked.profile }
                        : {}),
                    })
                  })()
                }}
              >
                Équipe
              </button>
            )}
          </div>
          {leadError && <p role="alert">{leadError}</p>}
        </article>

        {suggestion && (
          <article className="home-bento-tile home-bento-suggestion lift flex flex-col gap-2">
            <h2 className="home-bento-heading-note">Suggestion</h2>
            <p className="home-bento-note-text">{suggestion.text}</p>
            <button
              type="button"
              className="home-bento-note-btn"
              onClick={() => {
                if (suggestion.kind === "focus") {
                  backend.typeInto?.(
                    { projectId, workspaceSessionId, terminalId: suggestion.terminalId },
                    suggestion.prompt,
                  )
                  openTerminalInFocus(suggestion.terminalId)
                } else {
                  openRecentFile(suggestion.path)
                }
              }}
            >
              {suggestion.cta}
            </button>
          </article>
        )}

        {dayFeed.length > 0 && (
          <article className="home-bento-tile home-bento-feed lift flex flex-col gap-2">
            <h2 className="home-bento-heading-feed">Fil de la journée</h2>
            <ul className="flex flex-col gap-1.5">
              {dayFeed.map((event) => (
                <li key={event.id} className="home-bento-feed-item truncate">
                  <span className="home-bento-feed-time">{event.time} · </span>
                  <span>{event.text}</span>
                </li>
              ))}
            </ul>
          </article>
        )}

        <article className="home-bento-tile home-bento-files lift flex items-center gap-6 overflow-x-auto">
          <h2 className="home-bento-heading-files">Fichiers récents</h2>
          {recentFiles.length > 0 ? (
            <div className="flex items-center gap-6 whitespace-nowrap">
              {recentFiles.map((file) => (
                <button
                  key={file.path}
                  type="button"
                  className="home-bento-file-btn"
                  disabled={!canOpenFile}
                  onClick={() => openRecentFile(file.path)}
                >
                  {file.label}
                </button>
              ))}
            </div>
          ) : (
            <span className="home-bento-status">Aucun fichier récent</span>
          )}
          {fileError && (
            <span role="alert" className="home-bento-file-error">
              {fileError}
            </span>
          )}
        </article>
      </div>
    </section>
  )
}
