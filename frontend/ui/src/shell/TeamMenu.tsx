import type { AiProfile } from "@novadeck/core/desktop/ai-profiles"
import { Popover } from "@novadeck/toolkit/Popover"
import { Users } from "lucide-react"
import { useEffect, useState, type ReactNode } from "react"

import { sidebarCreateClasses } from "../sidebar/SidebarPanel"
import { readLead, saveLead, teamPresets, type LeadChoice, type TeamPreset } from "./teams"

const noProfiles: readonly Pick<AiProfile, "id" | "name">[] = []

export const TeamMenu = ({
  onCreate,
  profiles = noProfiles,
  onLaunchProfile,
  renderProfileCost,
  renderModelCost,
  agentModels,
}: {
  readonly onCreate: (team: TeamPreset, lead: LeadChoice) => void
  readonly profiles?: readonly Pick<AiProfile, "id" | "name">[]
  readonly onLaunchProfile?: ((profile: Pick<AiProfile, "id" | "name">) => void) | undefined
  readonly renderProfileCost?: ((id: string) => ReactNode) | undefined
  readonly renderModelCost?: ((id: string) => ReactNode) | undefined
  readonly agentModels?:
    | ((agent: LeadChoice["agent"]) => Promise<readonly { readonly id: string }[]>)
    | undefined
}): React.JSX.Element => {
  const [open, setOpen] = useState(false)
  const [lead, setLead] = useState(readLead)
  const [models, setModels] = useState<readonly { readonly id: string }[]>([])
  useEffect(() => {
    let active = true
    void agentModels?.(lead.agent)
      .then((list) => {
        if (active) setModels(list)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [agentModels, lead.agent])
  return (
    <Popover
      label="Nouvelle équipe"
      open={open}
      onOpenChange={setOpen}
      className="team-menu w-[min(300px,calc(100vw-24px))] p-[5px]"
      trigger={
        <button
          type="button"
          className={sidebarCreateClasses}
          aria-label="Nouvelle équipe"
          data-teams-create
        >
          <Users size={14} className="shrink-0" />
          <span className="min-w-0 truncate">Équipe</span>
        </button>
      }
    >
      <div className="flex flex-col gap-1 px-2 py-2">
        <label>
          Outil du chef
          <select
            aria-label="Outil du chef"
            value={lead.agent}
            onChange={(event) => {
              setModels([])
              setLead({ agent: event.target.value as LeadChoice["agent"], model: "", profile: "" })
            }}
          >
            <option value="claude">Claude Code</option>
            <option value="codex">Codex</option>
            <option value="agy">Antigravity</option>
          </select>
        </label>
        <label>
          Modèle du chef
          <select
            aria-label="Modèle du chef"
            value={models.some(({ id }) => id === lead.model) ? lead.model : ""}
            onChange={(event) => setLead({ ...lead, model: event.target.value })}
          >
            <option value="">{models.length ? "Par défaut" : "Inconnu"}</option>
            {models.map(({ id }) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </label>
        {lead.agent === "claude" && (
          <label>
            Profil du chef
            <select
              aria-label="Profil du chef"
              value={profiles.some(({ id }) => id === lead.profile) ? lead.profile : ""}
              onChange={(event) => setLead({ ...lead, profile: event.target.value })}
            >
              <option value="">Abonnement</option>
              {profiles.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
        {lead.profile ? (
          renderProfileCost?.(lead.profile)
        ) : lead.model ? (
          renderModelCost?.(lead.model)
        ) : (
          <small>Coût estimé : inconnu</small>
        )}
      </div>
      {profiles.length > 0 && onLaunchProfile && (
        <div className="mb-1 flex flex-col gap-0.5 pb-1" role="group" aria-label="Profils d'IA">
          {profiles.map((profile) => (
            <button
              key={profile.id}
              type="button"
              data-ai-profile-launch={profile.id}
              className="button quiet h-auto w-full flex-col items-start gap-0.5 px-[9px] py-2 text-left"
              onClick={() => {
                setOpen(false)
                onLaunchProfile(profile)
              }}
            >
              <span className="text-control font-medium">{`Claude · ${profile.name}`}</span>
              {renderProfileCost?.(profile.id)}
            </button>
          ))}
          <div className="separator mt-1 h-px w-full" aria-hidden="true" />
        </div>
      )}
      <div className="flex flex-col gap-0.5" role="group" aria-label="Équipes prêtes">
        {teamPresets.map((team) => (
          <button
            key={team.id}
            type="button"
            className="button quiet h-auto w-full flex-col items-start gap-0.5 px-[9px] py-2 text-left"
            onClick={() => {
              const checked = {
                ...lead,
                model: models.some(({ id }) => id === lead.model) ? lead.model : "",
                profile: profiles.some(({ id }) => id === lead.profile) ? lead.profile : "",
              }
              saveLead(checked)
              setOpen(false)
              onCreate(team, checked)
            }}
          >
            <span className="text-control font-medium">{team.label}</span>
            <span className="settings-description text-caption leading-4">{team.description}</span>
          </button>
        ))}
      </div>
      <p className="settings-description m-0 px-[9px] pt-1.5 pb-1 text-caption leading-4">
        S'ouvre dans le dossier du projet. Le chef prépare les fichiers partagés, te demande
        l'objectif, puis lance ses coéquipiers.
      </p>
    </Popover>
  )
}
