import { agentStats } from "@novadeck/core/agents/stats"
import { harnesses } from "@novadeck/core/harnesses"
import type { TerminalGlance, TerminalPhase } from "@novadeck/core/terminals/ending"
import type { TerminalMetadata } from "@novadeck/core/types"
import { useMemo, useSyncExternalStore } from "react"

import { useUiState, useWorkspaceServices } from "./controller/context"

const labels: Record<TerminalPhase, string> = {
  starting: "démarrage",
  waking: "réveil",
  sleeping: "en veille",
  idle: "inactif",
  done: "terminé",
  running: "écrit",
  waiting: "en attente",
  paused: "en pause",
  unheard: "non suivi",
  ended: "terminé",
}

export const GridTerminalStatus = ({
  phase,
  need,
  failed,
  snoozed,
}: TerminalGlance): React.JSX.Element => (
  <span className="grid-terminal-status">
    {need ? "attend ta réponse" : snoozed ? "reporté" : failed ? "en échec" : labels[phase]}
  </span>
)

export const GridTerminalFooter = ({
  terminal,
  context,
}: {
  readonly terminal: TerminalMetadata
  readonly context: string
}): React.JSX.Element => {
  const { telemetry } = useWorkspaceServices().backend
  const terminalId = terminal.id
  const usage = useMemo(
    () => telemetry.entry({ context, terminalId }),
    [telemetry, context, terminalId],
  )
  const stats = agentStats(useSyncExternalStore(usage.subscribe, usage.getSnapshot))
  const profileName = useUiState((state) =>
    terminal.profile
      ? state.aiProfiles.find((profile) => profile.id === terminal.profile)?.name
      : undefined,
  )
  const harnessId = terminal.state === "sleeping" ? terminal.agent : terminal.process
  const agent = harnesses.find(({ id }) => id === harnessId)
  const agentId = terminal.profile ?? agent?.id
  const agentLabel = profileName ?? agent?.shortName ?? "—"
  const share = stats?.context?.share
  const contextText = share == null ? "—" : `${Math.round(share * 100)} %`
  return (
    <footer className="grid-terminal-footer" data-agent={agentId}>
      <span>{agentLabel}</span>
      <span>contexte {contextText}</span>
      <span aria-hidden="true">·</span>
      <span className="grid-terminal-tokens">{stats?.tokenUsage ?? "—"} jetons</span>
    </footer>
  )
}
