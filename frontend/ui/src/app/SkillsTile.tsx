import type { SkillItem } from "./skills-tile"

export const SkillsTile = ({
  skills,
  open,
}: {
  readonly skills: readonly SkillItem[] | null
  readonly open: (skill: SkillItem) => void
}): React.JSX.Element => (
  <article
    className="home-bento-tile flex flex-col gap-2 overflow-auto"
    aria-labelledby="skills-title"
  >
    <h2 id="skills-title" className="home-bento-heading-note">
      Skills
    </h2>
    <p>Répertoire partiel : certains dossiers peuvent être inaccessibles.</p>
    <p>Utilisation : Claude Code, Codex et Antigravity inconnue ; historique non disponible.</p>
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
          </li>
        ))}
      </ul>
    )}
    <p>Skills jamais utilisées : inconnu.</p>
  </article>
)
