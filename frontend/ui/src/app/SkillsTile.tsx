import { harnesses } from "@novadeck/core/harnesses"

import {
  agentHasSkillTraces,
  formatSkillDate,
  type SkillItem,
  type SkillUsageReport,
} from "./skills-tile"

export const SkillsTile = ({
  skills,
  usage = null,
  open,
}: {
  readonly skills: readonly SkillItem[] | null
  readonly usage?: SkillUsageReport | null
  readonly open: (skill: SkillItem) => void
}): React.JSX.Element => {
  const anyTraces = Boolean(
    usage && (usage.entries.length > 0 || usage.startupCounts.some(({ count }) => count > 0)),
  )
  const unused =
    skills && anyTraces
      ? skills.filter((skill) => !usage?.entries.some((entry) => entry.skill === skill.name))
      : null

  return (
    <article
      className="home-bento-tile flex flex-col gap-2 overflow-auto"
      aria-labelledby="skills-title"
    >
      <h2 id="skills-title" className="home-bento-heading-note">
        Skills
      </h2>
      <p>Répertoire partiel : certains dossiers peuvent être inaccessibles.</p>
      {usage?.startupCounts.map(({ agent, count }) => {
        const label = harnesses.find(({ id }) => id === agent)?.shortName ?? agent
        return (
          <p key={agent}>
            {`${label} : + ${count} skills chargées au démarrage (noms non fournis)`}
          </p>
        )
      })}
      {skills === null ? (
        <p>Répertoire indisponible.</p>
      ) : skills.length === 0 ? (
        <p>Aucune skill trouvée dans les dossiers consultés.</p>
      ) : (
        <ul>
          {skills.map((skill) => (
            <li key={skill.path}>
              <button type="button" onClick={() => open(skill)}>
                {skill.name}
              </button>
              {skill.theme && ` · ${skill.theme}`}
              {skill.description && <p>{skill.description}</p>}
              <p className="home-bento-note-text">
                {harnesses
                  .map(({ id, shortName }) => {
                    if (!agentHasSkillTraces(usage, id)) return `${shortName} : inconnu`
                    const hit = usage?.entries.find(
                      (entry) => entry.skill === skill.name && entry.agent === id,
                    )
                    return hit
                      ? `${shortName} : ${hit.count} (${formatSkillDate(hit.lastUsedAt)})`
                      : `${shortName} : 0`
                  })
                  .join(" · ")}
              </p>
            </li>
          ))}
        </ul>
      )}
      <p>
        {unused === null
          ? "Skills jamais utilisées : inconnu."
          : unused.length === 0
            ? "Skills jamais utilisées : aucune."
            : `Skills jamais utilisées : ${unused.map((skill) => skill.name).join(", ")}`}
      </p>
    </article>
  )
}
