import { harnesses } from "@novadeck/core/harnesses"

import { formatSkillDate, type SkillItem, type SkillUsageReport } from "./skills-tile"

export const SkillsTile = ({
  skills,
  usage = null,
  open,
}: {
  readonly skills: readonly SkillItem[] | null
  readonly usage?: SkillUsageReport | null
  readonly open: (skill: SkillItem) => void
}): React.JSX.Element => {
  const complete = usage?.completeAgents ?? []
  const canList =
    complete.length > 0 && !usage?.partialAgents?.length && !usage?.startupCounts.length
  const untraced = canList
    ? skills?.filter((skill) => !usage?.entries.some((entry) => entry.skill === skill.name))
    : undefined
  return (
    <article
      className="home-bento-tile flex flex-col gap-2 overflow-auto"
      aria-labelledby="skills-title"
    >
      <h2 id="skills-title" className="home-bento-heading-note">
        Skills
      </h2>
      <p>Répertoire partiel : certains dossiers peuvent être inaccessibles.</p>
      <p>Usages relevés sur les 7 derniers jours.</p>
      {usage?.partialAgents?.length ? (
        <p>Lecture tronquée : les comptes indiquent un minimum sur 7 jours.</p>
      ) : null}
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
                    const hit = usage?.entries.find(
                      (entry) => entry.skill === skill.name && entry.agent === id,
                    )
                    return hit
                      ? `${shortName} : ${usage?.partialAgents?.includes(id) ? "au moins " : ""}${hit.count} (${formatSkillDate(hit.lastUsedAt)})`
                      : `${shortName} : ${complete.includes(id) && !usage?.startupCounts.some((count) => count.agent === id) ? "aucune trace sur 7 j" : "inconnu"}`
                  })
                  .join(" · ")}
              </p>
            </li>
          ))}
        </ul>
      )}
      <p>
        {untraced
          ? `Sans trace sur 7 jours : ${untraced.map((skill) => skill.name).join(", ") || "aucune"}.`
          : "Sans trace sur 7 jours : inconnu (lecture incomplète ou indisponible)."}
      </p>
    </article>
  )
}
