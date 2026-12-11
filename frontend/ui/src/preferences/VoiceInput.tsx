import { refusalText } from "@novadeck/core/addons/addon"
import { formatSize, stepLabel } from "@novadeck/core/addons/format"
import { installSize, type Voice, type VoiceState } from "@novadeck/core/addons/voice"
import { Chord } from "@novadeck/toolkit/Chord"
import { ConfirmDialog } from "@novadeck/toolkit/ConfirmDialog"
import { Select } from "@novadeck/toolkit/Select"
import { SubjectBar, SubjectDetail, SubjectName, SubjectSide } from "@novadeck/toolkit/SubjectBar"
import { Switch } from "@novadeck/toolkit/Switch"
import { Mic } from "lucide-react"
import { useState, type RefObject } from "react"

import { dictationKeys } from "../interaction/shortcuts"
import { AddonFailure, addonNoteClasses, addonRowClasses, InstallProgress } from "./addon-parts"
import { settingsCardClasses } from "./settings"
import { checkText, installedSize, languages, voiceOnDisk, voiceSetUp } from "./voice-addon"

export type VoiceAddon = {
  readonly state: VoiceState
  readonly actions: Pick<Voice, "install" | "cancel" | "uninstall" | "set">
}

// What the card says went wrong: the runner's failure, or the backend's refusal of any call.
const told = (state: VoiceState): string | null =>
  state.failure ?? (state.refused ? refusalText(state.refused, "la dictée vocale") : null)

// What the uninstall asks about, named as the card names it, and what it frees.
const uninstallBar = (shown: VoiceState): React.JSX.Element => (
  <SubjectBar>
    <SubjectSide>
      <Mic size={14} strokeWidth={1.5} aria-hidden="true" />
      <SubjectName>Dictée vocale</SubjectName>
    </SubjectSide>
    <SubjectDetail end>{formatSize(installedSize(shown))}</SubjectDetail>
  </SubjectBar>
)

const rowClasses = addonRowClasses
const noteClasses = addonNoteClasses

const Installing = ({
  installing,
  onCancel,
}: {
  readonly installing: NonNullable<VoiceState["installing"]>
  readonly onCancel: () => void
}): React.JSX.Element => {
  const { step, received, total } = installing
  const label = stepLabel(step)
  return (
    <InstallProgress
      title={`${label}${step === "check" ? "" : ` : ${step === "model" ? "modèle vocal" : "moteur vocal"}`}`}
      {...(step !== "check" && { detail: `${formatSize(received)} sur ${formatSize(total)}` })}
      label={label}
      received={step === "check" ? 0 : received}
      total={total}
      indeterminate={step === "check"}
      onCancel={onCancel}
    />
  )
}

// Voice input's card in Preferences' Addons tab: install it, choose how it listens, take
// it away. `voice` is absent where the backend has none.
export const VoiceInput = ({
  voice,
  open,
  portalContainer,
}: {
  readonly voice: VoiceAddon | undefined
  // Whether the card is on screen, which its select needs to know to close with the tab.
  readonly open: boolean
  readonly portalContainer: RefObject<HTMLElement | null>
}): React.JSX.Element => {
  const [selecting, setSelecting] = useState(false)
  const [confirming, setConfirming] = useState(false)
  // Set once the person confirms an uninstall, holding the failure then showing: the state
  // has no field for a removal under way, so the card waits for the engine to be gone or a
  // new failure to turn up.
  const [removing, setRemoving] = useState<{ readonly failure: string | null } | null>(null)
  if (removing && voice && (!voiceOnDisk(voice.state) || told(voice.state) !== removing.failure))
    setRemoving(null)
  if (!voice)
    return (
      <div className={settingsCardClasses}>
        <p className={`${rowClasses} m-0 ${noteClasses}`}>
          La dictée vocale n'est pas disponible ici.
        </p>
      </div>
    )
  const { state, actions } = voice
  const { installing } = state
  const failure = told(state)
  const failed = failure && <AddonFailure>{failure}</AddonFailure>
  // What an installed card can still do about a failure: install again, which fetches an
  // engine that is missing or out of date, runs the check, and skips models on disk. It
  // leaves voice input off if it was.
  const retry = actions.install
  if (!state.available)
    return (
      <div className={settingsCardClasses}>
        <p className={`${rowClasses} m-0 ${noteClasses}`}>
          Cette distribution ne contient aucun moteur vocal pour cette plateforme.
        </p>
      </div>
    )
  if (installing)
    return (
      <div className={settingsCardClasses}>
        <Installing installing={installing} onCancel={actions.cancel} />
      </div>
    )
  const busy = removing !== null
  const keys = dictationKeys()
  // What an uninstall frees, offered whenever anything of voice input is on disk, whatever its
  // check said: a model a cancel left behind, or an engine that never started, is reclaimed here.
  const uninstallRow = voiceOnDisk(state) && (
    <div className={rowClasses}>
      <span className="flex min-w-0 flex-col gap-1">
        <span>Désinstaller</span>
        <span className={noteClasses}>{`Libère ${formatSize(installedSize(state))}.`}</span>
      </span>
      <button
        type="button"
        className="button min-h-8 shrink-0 px-3 text-control"
        disabled={busy}
        onClick={() => setConfirming(true)}
      >
        {busy ? "Suppression…" : "Désinstaller"}
      </button>
    </div>
  )
  const confirmDialog = (
    <ConfirmDialog
      subject={confirming ? state : null}
      bar={uninstallBar}
      title={() => "Désinstaller cet ajout ?"}
      description={(shown) =>
        `Le moteur vocal et ses modèles sont supprimés de cet ordinateur, ce qui libère ${formatSize(installedSize(shown))}. Tu peux les réinstaller plus tard.`
      }
      confirmLabel="Désinstaller"
      cancelLabel="Annuler"
      onConfirm={() => {
        setConfirming(false)
        setRemoving({ failure })
        actions.uninstall()
      }}
      onCancel={() => setConfirming(false)}
      widthClassName="w-[min(380px,calc(100vw-32px))]"
    />
  )
  if (!voiceSetUp(state))
    return (
      <>
        <div className={settingsCardClasses}>
          {/* Off until it is set up: an install turns it on. */}
          <div className={rowClasses}>
            <span className="flex min-w-0 flex-col gap-1">
              <span id="voice-enabled">Activé</span>
              <span id="voice-enabled-description" className={noteClasses}>
                S'active après l'installation.
              </span>
            </span>
            <Switch
              checked={false}
              onChange={() => {}}
              disabled
              labelledBy="voice-enabled"
              describedBy="voice-enabled-description"
            />
          </div>
          <div className={rowClasses}>
            <span className={noteClasses}>
              {installSize(state) > 0
                ? `Télécharge ${formatSize(installSize(state))} une fois, puis fonctionne hors ligne.`
                : "Finalise la configuration de la dictée vocale."}
            </span>
            <button
              type="button"
              className="button primary min-h-8 shrink-0 px-3 text-control"
              disabled={busy}
              onClick={actions.install}
            >
              Installer
            </button>
          </div>
          {uninstallRow}
          {failed}
        </div>
        {confirmDialog}
      </>
    )
  return (
    <>
      <div className={settingsCardClasses}>
        <div className={rowClasses}>
          <span className="flex min-w-0 flex-col gap-1">
            <span id="voice-enabled">Activé</span>
            <span id="voice-enabled-description" className={noteClasses}>
              Maintiens <Chord keys={keys} /> dans un terminal, ou clique sur son micro, pour
              parler.
            </span>
          </span>
          <Switch
            checked={state.enabled}
            onChange={(enabled) => actions.set({ enabled })}
            disabled={busy}
            labelledBy="voice-enabled"
            describedBy="voice-enabled-description"
          />
        </div>
        <Select
          className={`${rowClasses} [&_[data-part=trigger]]:w-36`}
          label="Langue"
          items={languages}
          value={state.language}
          onValueChange={(language) => actions.set({ language })}
          disabled={busy}
          open={open && selecting}
          onOpenChange={setSelecting}
          portalContainer={portalContainer}
        />
        {state.check && (
          <div className={rowClasses}>
            <span className="flex min-w-0 flex-col gap-1">
              <span className={noteClasses}>{checkText(state.check)}</span>
            </span>
          </div>
        )}
        {uninstallRow}
        {failure && (
          <div className="flex items-center justify-between gap-6">
            {failed}
            <button
              type="button"
              className="button mr-4 min-h-8 shrink-0 px-3 text-control"
              disabled={busy}
              onClick={retry}
            >
              Réessayer
            </button>
          </div>
        )}
      </div>
      {confirmDialog}
    </>
  )
}
