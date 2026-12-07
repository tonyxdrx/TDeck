import { LABEL, STATE } from "./palette"
import type { QgAgent } from "./scene-qg"

export const AgentCard = ({
  agent,
  role,
  since,
  now,
  dark,
}: {
  agent: QgAgent
  role: string
  since: number
  now: number
  dark: boolean
}) => {
  const colors = dark ? LABEL.dark : LABEL.light
  return (
    <div
      id={`bureau-card-${agent.id}`}
      role="tooltip"
      style={{
        background: colors.bg,
        color: colors.fg,
        border: `1px solid ${colors.border}`,
        borderRadius: 10,
        padding: 8,
        fontSize: 12,
      }}
    >
      <strong>{agent.name}</strong>
      <br />
      {agent.model} · {role}
      <br />
      {STATE[agent.state].label}
      <br />
      {agent.task ?? "Sans tâche"}
      <br />
      depuis {Math.max(0, Math.floor((now - since) / 60000))} min
    </div>
  )
}
