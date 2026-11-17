import {
  aiProviders,
  type AiProfileDraft,
  type AiProfileSaved,
  type AiProfileTest,
  type AiProfileView,
  type AiProviderId,
} from "@novadeck/core/desktop/ai-profiles"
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

export type AiProfilesValue = {
  readonly list: () => Promise<readonly AiProfileView[]>
  readonly save: (draft: AiProfileDraft, key: string) => Promise<AiProfileSaved>
  readonly remove: (id: string) => Promise<readonly AiProfileView[]>
  readonly test: (draft: AiProfileDraft, key: string) => Promise<AiProfileTest>
  readonly onChanged?: (profiles: readonly AiProfileView[]) => void
}

export type BureauPreferenceValue = {
  readonly enabled: boolean
  readonly speed: "slow" | "normal" | "fast"
  readonly onChange: (next: {
    readonly enabled: boolean
    readonly speed: "slow" | "normal" | "fast"
  }) => void
}

const bureauSpeedChoices = [
  { label: "Lente", value: "slow" },
  { label: "Normale", value: "normal" },
  { label: "Rapide", value: "fast" },
] as const

const shellChoices = [
  { label: "CMD (par défaut)", value: "default" },
  { label: "Windows PowerShell", value: "powershell" },
  { label: "PowerShell 7", value: "pwsh" },
] as const

const providerChoices = aiProviders.map((provider) => ({
  label: provider.name,
  value: provider.id,
}))

type ProfileForm = {
  readonly id?: string
  readonly name: string
  readonly provider: AiProviderId
  readonly url: string
  readonly model: string
  readonly fastModel: string
  readonly key: string
}

const emptyProfileForm = (): ProfileForm => ({
  name: "",
  provider: "openrouter",
  url: aiProviders[0].url,
  model: "",
  fastModel: "",
  key: "",
})

const draftOfForm = (form: ProfileForm): AiProfileDraft => ({
  ...(form.id !== undefined ? { id: form.id } : {}),
  name: form.name,
  provider: form.provider,
  url: form.url,
  model: form.model,
  ...(form.fastModel.trim() ? { fastModel: form.fastModel.trim() } : {}),
})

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
  aiProfiles,
  bureau,
  open,
  portalContainer,
}: {
  readonly personal?: PersonalSettingsValue
  readonly aiProfiles?: AiProfilesValue
  readonly bureau?: BureauPreferenceValue
  readonly open: boolean
  readonly portalContainer: RefObject<HTMLElement | null>
}): React.JSX.Element => {
  const [settings, setSettings] = useState<PersonalSettings>(defaultPersonalSettings)
  const [address, setAddress] = useState("")
  const [selectOpen, setSelectOpen] = useState(false)
  const [bureauSpeedOpen, setBureauSpeedOpen] = useState(false)
  const [providerSelectOpen, setProviderSelectOpen] = useState(false)
  // The last test's outcome, or "testing" while one runs; cleared as the address changes.
  const [test, setTest] = useState<PhoneTestResult | "testing" | undefined>(undefined)
  const [profiles, setProfiles] = useState<readonly AiProfileView[]>([])
  const [form, setForm] = useState<ProfileForm>(emptyProfileForm)
  const [profileErrors, setProfileErrors] = useState<readonly string[]>([])
  const [profileTest, setProfileTest] = useState<AiProfileTest | "testing" | undefined>(undefined)

  useEffect(() => {
    if (!open || !personal) return undefined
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

  useEffect(() => {
    if (!open || !aiProfiles) return undefined
    let active = true
    void aiProfiles.list().then((loaded) => {
      if (!active) return
      setProfiles(loaded)
      aiProfiles.onChanged?.(loaded)
    })
    return () => {
      active = false
    }
  }, [open, aiProfiles])

  const change = (next: PersonalChange): void => {
    if (!personal) return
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

  const updateForm = (patch: Partial<ProfileForm>): void => {
    setForm((current) => ({ ...current, ...patch }))
    setProfileErrors([])
    setProfileTest(undefined)
  }

  const activeProvider = aiProviders.find((item) => item.id === form.provider) ?? aiProviders[0]

  return (
    <>
      {personal && (
        <>
          <section className="flex flex-col gap-2.5" aria-labelledby="personal-terminal">
            <header className="px-0.5">
              <h3 id="personal-terminal" className={sectionTitleClasses}>
                Terminal
              </h3>
              <p className={sectionDescriptionClasses}>
                Le programme qui s'ouvre dans chaque nouveau terminal (Windows seulement) ; ceux
                déjà ouverts gardent le leur. PowerShell 7 s'installe à part : sans lui, CMD
                s'ouvre.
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
                Les mêmes alertes que sur le bureau, quand Novadeck n'est pas au premier plan,
                envoyées aussi sur ton téléphone. Avec ntfy : installe l'appli ntfy, puis abonne-toi
                au même sujet. Avec Discord : colle l'URL d'un webhook de ton serveur. Sur ntfy.sh,
                quiconque connaît le sujet peut lire les messages : garde-le secret.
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
                <span
                  id="phone-address-hint"
                  className="settings-description text-control leading-5"
                >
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
      )}
      {aiProfiles && (
        <section className="flex flex-col gap-2.5" aria-labelledby="personal-ai-profiles">
          <header className="px-0.5">
            <h3 id="personal-ai-profiles" className={sectionTitleClasses}>
              Profils d'IA
            </h3>
            <p className={sectionDescriptionClasses}>
              Lance Claude Code sur d'autres modèles via une API compatible Anthropic (OpenRouter,
              Ollama Cloud, DeepSeek…), sans toucher à la connexion de ton abonnement Claude. La clé
              est chiffrée sur ce poste et n'est jamais réaffichée.
            </p>
          </header>
          <div className={settingsCardClasses}>
            {profiles.length === 0 ? (
              <div className={`preference-row ${settingRowClasses}`}>
                <span className="settings-description text-control leading-5">
                  Aucun profil enregistré.
                </span>
              </div>
            ) : (
              profiles.map((profile) => {
                const providerName =
                  aiProviders.find((item) => item.id === profile.provider)?.name ?? profile.provider
                return (
                  <div
                    key={profile.id}
                    data-ai-profile={profile.id}
                    className={`preference-row ${settingRowClasses}`}
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="font-medium">{profile.name}</span>
                      <span className="settings-description text-control leading-5">
                        {providerName} · {profile.model}
                        {profile.fastModel ? ` (rapide : ${profile.fastModel})` : ""} · clé{" "}
                        {profile.keyHint ?? "absente"}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        className="button min-h-8 px-2.5 text-control"
                        onClick={() => {
                          setForm({
                            id: profile.id,
                            name: profile.name,
                            provider: profile.provider,
                            url: profile.url,
                            model: profile.model,
                            fastModel: profile.fastModel ?? "",
                            key: "",
                          })
                          setProfileErrors([])
                          setProfileTest(undefined)
                        }}
                      >
                        Modifier
                      </button>
                      <button
                        type="button"
                        className="button min-h-8 px-2.5 text-control"
                        aria-label={`Supprimer ${profile.name}`}
                        onClick={() => {
                          void aiProfiles.remove(profile.id).then((left) => {
                            setProfiles(left)
                            aiProfiles.onChanged?.(left)
                            if (form.id === profile.id) setForm(emptyProfileForm())
                          })
                        }}
                      >
                        Supprimer
                      </button>
                    </span>
                  </div>
                )
              })
            )}
            <div className={`preference-row ${settingRowClasses} flex-col items-stretch gap-3`}>
              <span className="font-medium">
                {form.id ? `Modifier « ${form.name || form.id} »` : "Ajouter un profil"}
              </span>
              <div className="grid grid-cols-2 gap-2.5 max-[480px]:grid-cols-1">
                <label className="flex flex-col gap-1 text-control">
                  <span>Nom</span>
                  <span className="field flex h-9 items-center px-2">
                    <input
                      id="ai-profile-name"
                      className="field-input min-w-0 flex-1 text-control"
                      placeholder="Ex. DeepSeek"
                      autoComplete="off"
                      spellCheck={false}
                      value={form.name}
                      onChange={(event) => updateForm({ name: event.target.value })}
                    />
                  </span>
                </label>
                <div className="flex flex-col gap-1 text-control">
                  <Select
                    className="flex flex-col items-stretch gap-1 [&_[data-part=trigger]]:h-9 [&_[data-part=trigger]]:w-full"
                    label="Fournisseur"
                    items={providerChoices}
                    value={form.provider}
                    onValueChange={(next) => {
                      const chosen = aiProviders.find((item) => item.id === next)
                      if (chosen) {
                        updateForm({
                          provider: chosen.id,
                          url: chosen.id === "other" ? form.url : chosen.url,
                        })
                      }
                    }}
                    open={open && providerSelectOpen}
                    onOpenChange={setProviderSelectOpen}
                    portalContainer={portalContainer}
                  />
                </div>
              </div>
              <label className="flex flex-col gap-1 text-control">
                <span>URL (compatible Anthropic, sans /v1)</span>
                <span className="field flex h-9 items-center px-2">
                  <input
                    id="ai-profile-url"
                    className="field-input min-w-0 flex-1 text-control"
                    placeholder="https://openrouter.ai/api"
                    autoComplete="off"
                    spellCheck={false}
                    value={form.url}
                    onChange={(event) => updateForm({ url: event.target.value })}
                  />
                </span>
              </label>
              <div className="grid grid-cols-2 gap-2.5 max-[480px]:grid-cols-1">
                <label className="flex flex-col gap-1 text-control">
                  <span>Modèle principal</span>
                  <span className="field flex h-9 items-center px-2">
                    <input
                      id="ai-profile-model"
                      className="field-input min-w-0 flex-1 text-control"
                      placeholder={activeProvider.example || "Identifiant du modèle"}
                      autoComplete="off"
                      spellCheck={false}
                      value={form.model}
                      onChange={(event) => updateForm({ model: event.target.value })}
                    />
                  </span>
                </label>
                <label className="flex flex-col gap-1 text-control">
                  <span>Modèle rapide (optionnel)</span>
                  <span className="field flex h-9 items-center px-2">
                    <input
                      id="ai-profile-fast-model"
                      className="field-input min-w-0 flex-1 text-control"
                      placeholder="Défaut : modèle principal"
                      autoComplete="off"
                      spellCheck={false}
                      value={form.fastModel}
                      onChange={(event) => updateForm({ fastModel: event.target.value })}
                    />
                  </span>
                </label>
              </div>
              <label className="flex flex-col gap-1 text-control">
                <span>Clé API</span>
                <span className="field flex h-9 items-center px-2">
                  <input
                    id="ai-profile-key"
                    type="password"
                    className="field-input min-w-0 flex-1 text-control"
                    placeholder={
                      form.id ? "Vide = garder la clé enregistrée" : "Clé API du fournisseur"
                    }
                    autoComplete="new-password"
                    spellCheck={false}
                    value={form.key}
                    onChange={(event) => updateForm({ key: event.target.value })}
                  />
                </span>
              </label>
              {profileErrors.length > 0 && (
                <span
                  role="alert"
                  data-tone="danger"
                  className="settings-note text-control leading-5"
                >
                  {profileErrors.join(" ")}
                </span>
              )}
              {profileTest !== undefined && (
                <span
                  role="status"
                  {...(profileTest !== "testing" && !profileTest.ok
                    ? { "data-tone": "danger" }
                    : {})}
                  className="settings-note text-control leading-5"
                >
                  {profileTest === "testing"
                    ? "Test du profil en cours…"
                    : profileTest.ok
                      ? "Test réussi : le modèle répond et appelle bien les outils."
                      : profileTest.message}
                </span>
              )}
              <span className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="button primary min-h-9 px-3"
                  onClick={() => {
                    setProfileErrors([])
                    void aiProfiles.save(draftOfForm(form), form.key).then((saved) => {
                      if (!saved.ok) {
                        setProfileErrors(saved.errors)
                        return
                      }
                      setProfiles(saved.profiles)
                      aiProfiles.onChanged?.(saved.profiles)
                      setForm(emptyProfileForm())
                    })
                  }}
                >
                  Enregistrer
                </button>
                <button
                  type="button"
                  className="button min-h-9 px-3"
                  disabled={profileTest === "testing"}
                  onClick={() => {
                    setProfileTest("testing")
                    void aiProfiles.test(draftOfForm(form), form.key).then(setProfileTest)
                  }}
                >
                  Tester le profil
                </button>
                {form.id !== undefined && (
                  <button
                    type="button"
                    className="button quiet min-h-9 px-3"
                    onClick={() => {
                      setForm(emptyProfileForm())
                      setProfileErrors([])
                      setProfileTest(undefined)
                    }}
                  >
                    Nouveau
                  </button>
                )}
              </span>
            </div>
          </div>
        </section>
      )}
      {bureau && (
        <section className="flex flex-col gap-2.5" aria-labelledby="personal-bureau">
          <header className="px-0.5">
            <h3 id="personal-bureau" className={sectionTitleClasses}>
              Bureau (pixel art)
            </h3>
            <p className={sectionDescriptionClasses}>
              Affiche le bouton « Bureau » dans la barre latérale et règle la vitesse des animations
              des personnages.
            </p>
          </header>
          <div className={settingsCardClasses}>
            <div className={`preference-row ${settingRowClasses}`}>
              <span className="flex min-w-0 flex-col gap-1">
                <span id="bureau-enabled-label">Bouton Bureau</span>
                <span className="settings-description text-control leading-5">
                  Ouvre la vue isométrique de l'équipe au-dessus de l'espace de travail.
                </span>
              </span>
              <Switch
                checked={bureau.enabled}
                onChange={(enabled) => bureau.onChange({ enabled, speed: bureau.speed })}
                labelledBy="bureau-enabled-label"
              />
            </div>
            <Select
              className={`preference-row ${settingRowClasses} [&_[data-part=trigger]]:w-52`}
              label="Vitesse des animations"
              items={bureauSpeedChoices}
              value={bureau.speed}
              onValueChange={(speed) =>
                bureau.onChange({
                  enabled: bureau.enabled,
                  speed: speed as "slow" | "normal" | "fast",
                })
              }
              open={open && bureauSpeedOpen}
              onOpenChange={setBureauSpeedOpen}
              portalContainer={portalContainer}
            />
          </div>
        </section>
      )}
    </>
  )
}
