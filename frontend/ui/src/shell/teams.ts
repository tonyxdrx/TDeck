import type { AiProfile } from "@novadeck/core/desktop/ai-profiles"

export type TeamPreset = {
  readonly id: "full" | "code" | "research" | "workers"
  readonly label: string
  readonly description: string
  readonly title: string
  readonly teammates: string
  readonly quota: string
}

export const teamPresets: readonly TeamPreset[] = [
  {
    id: "full",
    label: "Équipe complète",
    description: "Claude chef, Antigravity chercheur et testeur, Codex codeur.",
    title: "Chef d'équipe",
    teammates:
      "deux coéquipiers : un Antigravity (recherche, lecture de documentation, tests dans le navigateur, vérification visuelle) et un Codex (écriture du code, tâches courtes et bien définies)",
    quota:
      "Codex a un petit quota mensuel, donne-lui des tâches précises ; confie la recherche et les gros volumes à lire à Antigravity, et garde pour toi le plan et la relecture.",
  },
  {
    id: "code",
    label: "Duo code",
    description: "Claude chef et relecteur, Codex codeur.",
    title: "Chef de code",
    teammates: "un coéquipier Codex (écriture du code, tâches courtes et bien définies)",
    quota:
      "Codex a un petit quota mensuel, donne-lui des tâches précises et regroupées ; garde pour toi le plan et la relecture.",
  },
  {
    id: "research",
    label: "Recherche et doc",
    description: "Claude chef et rédacteur, Antigravity chercheur.",
    title: "Chef de recherche",
    teammates:
      "un coéquipier Antigravity (recherche sur le web, synthèse de sources, lecture de documentation, notes dans le dossier docs)",
    quota:
      "confie la recherche et la lecture à Antigravity, et garde pour toi le plan, la synthèse finale et la relecture.",
  },
  {
    id: "workers",
    label: "Chef + ouvriers IA",
    description: "Claude chef et relecteur, ouvriers sur profils d'IA.",
    title: "Chef d'équipe",
    teammates:
      "des ouvriers Claude sur les profils d'IA disponibles (écriture du code, tests et tâches répétitives) ; n'ouvre Codex et Antigravity que sur ma demande",
    quota:
      "délègue le gros du code, les tests et les tâches répétitives aux ouvriers sur profils d'IA, n'ouvre Codex et Antigravity que sur ma demande, et garde pour toi le plan et la relecture.",
  },
]

const safeProfileList = (profiles: readonly Pick<AiProfile, "id" | "name">[]): string =>
  profiles
    .map(({ id, name }) => `${name.replace(/["%!^&|<>$`\r\n]/g, "").trim()} (profile ${id})`)
    .join(", ")

export const teamBrief = (
  { teammates, quota }: Pick<TeamPreset, "teammates" | "quota">,
  profiles: readonly Pick<AiProfile, "id" | "name">[] = [],
): string =>
  [
    "Tu es le chef d'équipe de ce projet dans Novadeck. Réponds en français.",
    "Avant tout, regarde le dossier courant : si c'est mon dossier personnel ou un dossier sans rapport avec un projet, propose-moi de créer un sous-dossier pour le projet, puis travaille dedans et ouvre tes coéquipiers dans ce sous-dossier.",
    "Étape 1 : à la racine du dossier, crée ce qui manque parmi AGENTS.md (règles communes : lire TACHES.md et JOURNAL.md avant de commencer, ne toucher qu'aux fichiers de sa tâche, noter chaque action terminée dans JOURNAL.md avec son handle, prévenir le chef quand c'est fini ou bloqué), CLAUDE.md (qui contient seulement @AGENTS.md), TACHES.md (tableau : tâche, responsable, statut, détails) et JOURNAL.md.",
    "Étape 2 : demande-moi l'objectif du projet, avec au besoin deux ou trois questions courtes.",
    `Étape 3 : découpe l'objectif en tâches dans TACHES.md, puis ouvre dans Novadeck ${teammates}. Donne à chacun une mission précise, avec les fichiers concernés.`,
    "Étape 4 : attends leurs comptes rendus, relis leur travail avant de marquer une tâche finie, renvoie ce qui ne va pas, et fais-moi un point clair à chaque étape importante.",
    `Économise les quotas : ${quota}`,
    ...(profiles.length > 0
      ? [
          `Profils d'IA disponibles (${safeProfileList(profiles)}) : ouvre-les avec open_agent (agent claude, profile ${profiles[0]!.id}) ; donne-leur le gros du code, les tests et les tâches répétitives ; garde le plan et la relecture.`,
        ]
      : []),
  ].join(" ")

const unsafeInQuotes = (text: string): boolean =>
  /["%!^&|<>$`]/.test(text) || Array.from(text).some((char) => char.charCodeAt(0) < 32)

export const teamCommand = (
  team: Pick<TeamPreset, "id" | "teammates" | "quota">,
  profiles: readonly Pick<AiProfile, "id" | "name">[] = [],
): string => {
  const brief = teamBrief(team, profiles)
  if (unsafeInQuotes(brief)) throw new Error(`The ${team.id} team's brief can't go in quotes.`)
  return `claude "${brief}"`
}
