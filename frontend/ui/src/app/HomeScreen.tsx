import { harnesses } from "@novadeck/core/harnesses"
import type { HistoryState } from "@novadeck/core/history"
import { noInbox } from "@novadeck/core/inbox"
import type { AgentConnection } from "@novadeck/core/port"
import { createStore } from "@novadeck/core/store"
import type { CSSProperties } from "react"
import { useMemo, useState } from "react"

import { teamCommand, teamPresets } from "../shell/teams"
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
import { currentState, sameItems } from "./selectors"

import "./home-screen.css"

const noHistory = createStore<HistoryState>({ rows: [] })
const noAgents = createStore<readonly AgentConnection[]>([])

export const HomeScreen = (): React.JSX.Element => {
  const { backend, commands, navigation } = useWorkspaceServices()
  const projectId = useWorkspaceState((workspace) => workspace.activeProjectId)
  const terminals = useWorkspaceState(
    (workspace) => currentState(workspace).roster.terminals,
    sameItems,
  )
  const aiProfiles = useUiState((state) => state.aiProfiles)
  const inboxRows = useStoreSelector((backend.inbox ?? noInbox).state, (state) => state.items)
  const works = useStoreSelector(backend.works?.state ?? noWorks, (state) => state.works, sameWorks)
  const historyRows = useStoreSelector(backend.history?.state ?? noHistory, (state) => state.rows)
  const agentConnections = useStoreSelector(backend.agents?.state ?? noAgents, (state) => state)

  const [today] = useState(() => formatHomeDate(Date.now()))
  const waiting = useMemo(() => selectWaitingAgents(inboxRows, projectId), [inboxRows, projectId])
  const suggestion = useMemo(
    () => deriveSuggestion(terminals, inboxRows, works, projectId),
    [terminals, inboxRows, works, projectId],
  )
  const dayFeed = useMemo(
    () => deriveDayFeed(terminals, inboxRows, works, historyRows, projectId),
    [terminals, inboxRows, works, historyRows, projectId],
  )
  const recentFiles = useMemo(
    () => deriveRecentFiles(works, terminals, projectId),
    [works, terminals, projectId],
  )

  const openTerminalInFocus = (terminalId: string): void => {
    commands.reveal(terminalId)
    commands.openFocus(terminalId)
    navigation.go({ screen: "workspace", view: "focus", terminal: terminalId })
  }

  const canOpenFile = backend.companions?.openInProject !== undefined
  const openRecentFile = (path: string, copy: string | undefined): void => {
    if (!canOpenFile) return
    void commands.openProjectFile(path, {
      preview: true,
      copy: copy ?? copyOf(works, projectId, path),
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
      aria-labelledby="home-title"
    >
      <header className="flex items-end justify-between gap-4 px-1">
        <div className="flex flex-col gap-0.5">
          <span className="home-bento-date">{today}</span>
          <h1 id="home-title" className="home-bento-title">
            Bonjour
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
        {waiting.primary && (
          <article
            className="home-bento-tile home-bento-resume lift flex flex-col gap-3"
            style={{ "--tile-accent": agentCssToken(waiting.primary.agent) } as CSSProperties}
            aria-label="Reprendre"
          >
            <div className="flex items-center gap-2">
              <span className="home-bento-agent-pill">{waiting.primary.agentLabel}</span>
              <span className="home-bento-status">attend ta réponse</span>
            </div>
            <h2 className="home-bento-resume-title">{waiting.primary.title}</h2>
            <pre className="home-bento-excerpt flex-1 overflow-hidden">
              {waiting.primary.excerpt}
            </pre>
            <div className="flex flex-wrap items-center gap-2.5">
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

        <article className="home-bento-tile home-bento-launch lift flex flex-col gap-3">
          <h2 className="home-bento-heading-launch">Lancer</h2>
          <div className="home-bento-launch-grid">
            {harnesses.map((harness) => (
              <button
                key={harness.id}
                type="button"
                className="home-bento-launch-btn"
                disabled={!canLaunchAgent(harness.id)}
                onClick={() => commands.add({ title: harness.shortName, command: harness.id })}
              >
                {harness.shortName}
              </button>
            ))}
            <button
              type="button"
              className="home-bento-launch-btn"
              onClick={() =>
                commands.add({
                  title: primaryTeam.title,
                  command: teamCommand(primaryTeam, aiProfiles),
                })
              }
            >
              Équipe
            </button>
          </div>
        </article>

        {suggestion && (
          <article className="home-bento-tile home-bento-suggestion lift flex flex-col justify-between gap-3">
            <div className="flex flex-col gap-2">
              <h2 className="home-bento-heading-note">Suggestion</h2>
              <p className="home-bento-note-text">{suggestion.text}</p>
            </div>
            <button
              type="button"
              className="home-bento-note-btn"
              onClick={() =>
                suggestion.kind === "focus"
                  ? openTerminalInFocus(suggestion.terminalId)
                  : openRecentFile(suggestion.path, suggestion.copy)
              }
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

        <article className="home-bento-tile home-bento-files lift flex items-center gap-5 overflow-x-auto">
          <h2 className="home-bento-heading-files">Fichiers récents</h2>
          {recentFiles.length > 0 ? (
            <div className="flex items-center gap-3">
              {recentFiles.map((file) => (
                <button
                  key={file.path}
                  type="button"
                  className="home-bento-file-btn"
                  disabled={!canOpenFile}
                  onClick={() => openRecentFile(file.path, file.copy)}
                >
                  {file.label}
                </button>
              ))}
            </div>
          ) : (
            <span className="home-bento-status">Aucun fichier récent</span>
          )}
        </article>
      </div>
    </section>
  )
}
