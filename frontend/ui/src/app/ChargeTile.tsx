import { harnesses, type AgentName } from "@novadeck/core/harnesses"

import type { ChargeResult } from "./charge"

const nameOf = (agent: string): string =>
  harnesses.find((harness) => harness.id === agent)?.shortName ?? agent

export const ChargeTile = ({
  result,
  onCapability,
}: {
  readonly result: ChargeResult
  readonly onCapability: (agent: AgentName, capable: boolean) => void
}): React.JSX.Element => (
  <article className="home-bento-tile flex flex-col gap-2" aria-labelledby="charge-title">
    <h2 id="charge-title" className="home-bento-heading-note">
      Répartition de la charge
    </h2>
    <p className="home-bento-note-text">
      {result.proposed
        ? `Outil proposé : ${nameOf(result.proposed)}`
        : "Aucune proposition : quota ou capacité inconnu, ou outil indisponible."}
    </p>
    <ul className="flex flex-col gap-1" aria-label="Terminaux ouverts par outil">
      {result.rows.map((row) => (
        <li key={row.agent}>
          <label>
            <input
              type="checkbox"
              checked={row.capable}
              onChange={(event) => onCapability(row.agent, event.target.checked)}
            />{" "}
            {`Adapté à la tâche : ${nameOf(row.agent)}`}
          </label>
          {" · "}
          {`${nameOf(row.agent)} : ${row.terminals === null ? "nombre inconnu" : `${row.terminals} ${row.terminals === 1 ? "terminal ouvert" : "terminaux ouverts"}`} · ${row.quota === null ? "quota inconnu" : `${Math.round(row.quota * 100)} % utilisé`}`}
          {row.inactive && <span> · aucun terminal ouvert</span>}
        </li>
      ))}
    </ul>
  </article>
)
