import {
  defaultPersonalSettings,
  phoneTargetOf,
  type PersonalChange,
  type PersonalSettings,
  type PersonalShell,
  type PhoneTestResult,
} from "@novadeck/core/desktop/personal"
import { Select } from "@novadeck/toolkit/Select"
import { Switch } from "@novadeck/toolkit/Switch"
import { useEffect, useState, type RefObject } from "react"

import { settingRowClasses, settingsCardClasses } from "./settings"

export type PersonalSettingsValue = {
  readonly get: () => Promise<PersonalSettings>
  readonly set: (change: PersonalChange) => Promise<PersonalSettings>
  readonly testPhone: (address: string) => Promise<PhoneTestResult>
  readonly shells?: boolean
}

const shellChoices = [
  { label: "CMD (par défaut)", value: "default" },
  { label: "Windows PowerShell", value: "powershell" },
  { label: "PowerShell 7", value: "pwsh" },
] as const

const randomTopic = (): string => {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789"
  const bytes = crypto.getRandomValues(new Uint8Array(18))
  return `novadeck-${Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("")}`
}

export const phoneAddressHint = (address: string): string => {
  const trimmed = address.trim()
  if (!trimmed) return "Aucune adresse : rien n'est envoyé au téléphone."
  const target = phoneTargetOf(trimmed)
  if (!target) {
    return "Adresse non reconnue : un sujet ntfy, une URL ntfy ou un webhook Discord."
  }
  return target.kind === "discord"
    ? "Les notifications iront dans ce salon Discord."
    : `Les notifications iront sur ${target.url} : abonne-toi à ce sujet dans l'appli ntfy.`
}

const sectionTitleClasses = "section-label m-0 text-label font-medium"
const sectionDescriptionClasses = "settings-description m-0 mt-1.5 text-control leading-5"

export const PersonalSettingsPanel = ({
  personal,
  open,
  portalContainer,
}: {
  readonly personal: PersonalSettingsValue
  readonly open: boolean
  readonly portalContainer: RefObject<HTMLElement | null>
}): React.JSX.Element => {
  const [settings, setSettings] = useState<PersonalSettings>(defaultPersonalSettings)
  const [address, setAddress] = useState("")
  const [selectOpen, setSelectOpen] = useState(false)
  // The last test's outcome, or "testing" while one runs; cleared as the address changes.
  const [test, setTest] = useState<PhoneTestResult | "testing" | undefined>(undefined)

  useEffect(() => {
    if (!open) return undefined
    let active = true
    void personal.get().then((loaded) => {
      if (!active) return
      setSettings(loaded)
      setAddress(loaded.phone.address)
    })
    return () => {
      active = false
    }
  }, [open, personal])

  const change = (next: PersonalChange): void => {
    void personal.set(next).then((saved) => {
      setSettings(saved)
      if (next.phone?.address !== undefined) setAddress(saved.phone.address)
    })
  }

  const commitAddress = (): void => {
    if (address.trim() !== settings.phone.address) {
      change({ phone: { address: address.trim() } })
    }
  }

  return (
    <>
      <section className="flex flex-col gap-2.5" aria-labelledby="personal-terminal">
        <header className="px-0.5">
          <h3 id="personal-terminal" className={sectionTitleClasses}>
            Terminal
          </h3>
          <p className={sectionDescriptionClasses}>
            Le programme qui s'ouvre dans chaque nouveau terminal (Windows seulement) ; ceux déjà
            ouverts gardent le leur. PowerShell 7 s'installe à part : sans lui, CMD s'ouvre.
          </p>
        </header>
        <div className={settingsCardClasses}>
          <Select
            className={`preference-row ${settingRowClasses} [&_[data-part=trigger]]:w-52`}
            label="Nouveaux terminaux"
            items={shellChoices}
            value={settings.shell}
            disabled={personal.shells === false}
            onValueChange={(shell) => change({ shell: shell as PersonalShell })}
            open={open && selectOpen}
            onOpenChange={setSelectOpen}
            portalContainer={portalContainer}
          />
        </div>
      </section>
      <section className="flex flex-col gap-2.5" aria-labelledby="personal-phone">
        <header className="px-0.5">
          <h3 id="personal-phone" className={sectionTitleClasses}>
            Notifications sur le téléphone
          </h3>
          <p className={sectionDescriptionClasses}>
            Les mêmes alertes que sur le bureau, quand Novadeck n'est pas au premier plan, envoyées
            aussi sur ton téléphone. Avec ntfy : installe l'appli ntfy, puis abonne-toi au même
            sujet. Avec Discord : colle l'URL d'un webhook de ton serveur. Sur ntfy.sh, quiconque
            connaît le sujet peut lire les messages : garde-le secret.
          </p>
        </header>
        <div className={settingsCardClasses}>
          <div className={`preference-row ${settingRowClasses} flex-col items-stretch gap-2`}>
            <label htmlFor="phone-address">Adresse</label>
            <span className="flex items-center gap-2">
              <span className="field flex h-9 min-w-0 flex-1 items-center px-2">
                <input
                  id="phone-address"
                  className="field-input min-w-0 flex-1 text-control"
                  aria-describedby="phone-address-hint"
                  placeholder="Sujet ntfy, URL ntfy ou webhook Discord"
                  autoComplete="off"
                  spellCheck={false}
                  value={address}
                  onChange={(event) => {
                    setAddress(event.target.value)
                    setTest(undefined)
                  }}
                  onBlur={commitAddress}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") commitAddress()
                  }}
                />
              </span>
              <button
                type="button"
                className="button min-h-9 shrink-0 px-3"
                onClick={() => {
                  const next = randomTopic()
                  setAddress(next)
                  change({ phone: { address: next } })
                }}
              >
                Nouveau sujet
              </button>
              <button
                type="button"
                className="button min-h-9 shrink-0 px-3"
                disabled={test === "testing" || !phoneTargetOf(address)}
                onClick={() => {
                  commitAddress()
                  setTest("testing")
                  void personal.testPhone(address.trim()).then(setTest)
                }}
              >
                Tester
              </button>
            </span>
            <span id="phone-address-hint" className="settings-description text-control leading-5">
              {phoneAddressHint(address)}
            </span>
            {test !== undefined && (
              <span role="status" className="settings-description text-control leading-5">
                {test === "testing"
                  ? "Envoi du test…"
                  : test.ok
                    ? "Test envoyé : vérifie ton téléphone."
                    : `Échec : ${test.reason}`}
              </span>
            )}
          </div>
          <div className={`preference-row ${settingRowClasses}`}>
            <span className="flex min-w-0 flex-col gap-1">
              <span id="phone-needs-label">Quand un agent a besoin de toi</span>
              <span className="settings-description text-control leading-5">
                Une question, une autorisation, ou un souci qui l'arrête.
              </span>
            </span>
            <Switch
              checked={settings.phone.needs}
              onChange={(needs) => change({ phone: { needs } })}
              labelledBy="phone-needs-label"
            />
          </div>
          <div className={`preference-row ${settingRowClasses}`}>
            <span className="flex min-w-0 flex-col gap-1">
              <span id="phone-finished-label">Quand un agent a fini</span>
              <span className="settings-description text-control leading-5">
                Son compte rendu de tâche, ou un tour qui a échoué.
              </span>
            </span>
            <Switch
              checked={settings.phone.finished}
              onChange={(finished) => change({ phone: { finished } })}
              labelledBy="phone-finished-label"
            />
          </div>
        </div>
      </section>
    </>
  )
}
