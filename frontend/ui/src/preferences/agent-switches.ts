import { harnesses, type AgentName } from "@novadeck/core/harnesses"

// An agent the person can connect, as its switch shows it.
export type AgentSwitch = {
  readonly agent: AgentName
  readonly available: boolean
  readonly connected: boolean
  readonly busy: boolean
  readonly error?: string
  readonly limited?: "own-status-line" | undefined
  // The command that installs it, while it is not `available`.
  readonly installer?: string | undefined
}

export const agentLabels = Object.fromEntries(
  harnesses.map(({ id, name }) => [id, name]),
) as Record<AgentName, string>

// Only a state worth knowing gets a note; the switch already shows on or off.
export const agentNote = ({
  available,
  connected,
  busy,
  error,
}: AgentSwitch): string | undefined => {
  if (busy) return connected ? "Déconnexion…" : "Connexion…"
  if (error) return error
  if (!available) return "Non installé"
  return undefined
}

// What a connected agent's limit means for messaging with it, under its name; nothing
// where none, or while it changes.
const limitNotes: Readonly<Record<NonNullable<AgentSwitch["limited"]>, string>> = {
  "own-status-line":
    "Cet agent utilise sa propre barre d'état, ce qui bloque celle de TDeck sous Windows : les messages ne peuvent pas le réveiller tant que tu ne lui as pas envoyé de consigne. Retire sa barre d'état dans ses réglages pour lever cette limite.",
}

export const agentLimit = ({ connected, busy, limited }: AgentSwitch): string | undefined =>
  !connected || busy || limited === undefined ? undefined : limitNotes[limited]

// What connecting means, shown above the switches.
export const agentsExplanation =
  "Active les fonctions de TDeck dans tes agents, comme la reprise de session après redémarrage. Connecter ajoute un petit plugin ; désactiver le retire."
