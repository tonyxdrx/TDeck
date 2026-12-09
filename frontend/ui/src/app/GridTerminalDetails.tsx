import { agentStats } from "@novadeck/core/agents/stats"
import { harnesses } from "@novadeck/core/harnesses"
import type { TerminalGlance, TerminalPhase } from "@novadeck/core/terminals/ending"
import type { TerminalMetadata } from "@novadeck/core/types"
import { useMemo, useSyncExternalStore } from "react"

import { useWorkspaceServices } from "./controller/context"

const labels: Record<TerminalPhase, string> = {
  starting: "Starting",
  waking: "Waking",
  sleeping: "Sleeping",
  idle: "Idle",
  done: "Done",
  running: "Working",
  waiting: "Waiting",
  paused: "Paused",
  unheard: "Unheard",
  ended: "Ended",
}

export const GridTerminalStatus = ({
  phase,
  need,
  failed,
  snoozed,
}: TerminalGlance): React.JSX.Element => (
  <span className="grid-terminal-status">
    {need ? "Awaiting reply" : snoozed ? "Snoozed" : failed ? "Failed" : labels[phase]}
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
  const agentId = terminal.state === "sleeping" ? terminal.agent : terminal.process
  const agent = harnesses.find(({ id }) => id === agentId)
  const share = stats?.context?.share
  return (
    <footer className="grid-terminal-footer" data-agent={agent?.id}>
      <span>{agent?.shortName ?? "—"}</span>
      <span>Context {share == null ? "—" : stats?.context?.label}</span>
      <span className="grid-terminal-tokens">{stats?.tokenUsage ?? "—"} tokens</span>
    </footer>
  )
}
