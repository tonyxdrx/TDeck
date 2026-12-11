import type { AiProfile } from "@novadeck/core/desktop/ai-profiles"
import { Popover } from "@novadeck/toolkit/Popover"
import { Users } from "lucide-react"
import { useState, type ReactNode } from "react"

import { sidebarCreateClasses } from "../sidebar/SidebarPanel"
import { teamPresets, type TeamPreset } from "./teams"

const noProfiles: readonly Pick<AiProfile, "id" | "name">[] = []

export const TeamMenu = ({
  onCreate,
  profiles = noProfiles,
  onLaunchProfile,
  renderProfileCost,
}: {
  readonly onCreate: (team: TeamPreset) => void
  readonly profiles?: readonly Pick<AiProfile, "id" | "name">[]
  readonly onLaunchProfile?: ((profile: Pick<AiProfile, "id" | "name">) => void) | undefined
  readonly renderProfileCost?: ((id: string) => ReactNode) | undefined
}): React.JSX.Element => {
  const [open, setOpen] = useState(false)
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
              setOpen(false)
              onCreate(team)
            }}
          >
            <span className="text-control font-medium">{team.label}</span>
            <span className="settings-description text-caption leading-4">{team.description}</span>
          </button>
        ))}
      </div>
      <p className="settings-description m-0 px-[9px] pt-1.5 pb-1 text-caption leading-4">
        S'ouvre dans le dossier du projet. Claude prépare les fichiers partagés, te demande
        l'objectif, puis lance ses coéquipiers.
      </p>
    </Popover>
  )
}
