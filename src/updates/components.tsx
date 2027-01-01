import { useRef } from "react";
import { RefreshCw } from "lucide-react";
import { useLayer } from "../escape";
import { SettingRow, SettingsSection, Switch } from "../settings";
import { UpdateNotes } from "../UpdateNotes";
import { updateLang } from "./texts";
import { isBusy, progressLabel, useUpdater, type Updater } from "./updater";

/** Ligne du pied de la barre latérale, sous Réglages. */
export function UpdateRow({ updater }: { updater: Updater }) {
  const state = useUpdater(updater);
  const { enabled, current, phase, found, installed, upToDate } = state;
  const t = updater.texts();
  const icon = <RefreshCw size={15} strokeWidth={1.75} />;
  if (!enabled)
    return (
      <div className="updates-row static">
        {icon}
        <span className="updates-row-label">{t.version}</span>
        <span className="updates-row-version">{current}</span>
      </div>
    );
  const busy = isBusy(state);
  // Une version déjà trouvée reste proposée pendant la recherche automatique suivante
  const checking = phase === "checking" && !found;
  const label =
    progressLabel(state, updater) ??
    (found ? t.availableRow(found.version) : checking ? t.checking : upToDate ? t.upToDateRow(updater.name) : t.rest);
  return (
    <button type="button" className={`updates-row${found ? " available" : ""}`} disabled={busy || checking} title={t.installed(current)} onClick={() => void (installed ? updater.install() : updater.check("row"))}>
      {found ? <i className="updates-dot" /> : icon}
      <span className="updates-row-label">{label}</span>
      {!found && <span className="updates-row-version">{current}</span>}
    </button>
  );
}

/** Fenêtre « Mise à jour disponible » : à placer une fois, à la racine de l'app. Elle ne s'ouvre jamais toute seule. */
export function UpdateDialog({ updater }: { updater: Updater }) {
  const { found, current, installed, dialogOpen } = useUpdater(updater);
  const open = dialogOpen && !!found;

  const box = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLButtonElement>(null);
  useLayer(open && updater.closeDialog, "update", box, main);

  if (!dialogOpen || !found) return null;
  const t = updater.texts();
  const title = installed ? t.installedTitle : t.title;
  return (
    <div className="updates-backdrop" ref={box} onMouseDown={(e) => {
      if (e.target !== e.currentTarget) return;
      // Le clavier revient à ce qui l'avait avant : voir `Backdrop`
      e.preventDefault();
      updater.closeDialog();
    }}>
      <div className="updates-dialog" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        <p>{installed ? t.installedMessage(updater.name, found.version) : t.message(updater.name, found.version, current || "?")}</p>
        <UpdateNotes notes={found.notes} lang={updateLang(updater.language())} title={t.notes} />
        <div className="updates-actions">
          <button type="button" className="button" onClick={updater.closeDialog}>
            {t.later}
          </button>
          <button type="button" className="button primary" ref={main} onClick={() => void updater.install()}>
            {installed ? t.relaunch(updater.name) : t.install}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Section « Mises à jour » des Réglages : toujours la dernière de `SettingsList`. */
export function UpdateSettings({ updater }: { updater: Updater }) {
  const state = useUpdater(updater);
  const { enabled, current, phase, found, installed, lastCheck, auto } = state;
  const t = updater.texts();
  const date = lastCheck && new Date(lastCheck).toLocaleString(updateLang(updater.language()), { dateStyle: "medium", timeStyle: "short" });
  const label = progressLabel(state, updater) ?? (found ? t.show : phase === "checking" ? t.checking : t.checkNow);
  const busy = isBusy(state) || (phase === "checking" && !found);
  return (
    <SettingsSection id="updates" icon={RefreshCw} title={t.rest} tint="green" summary={progressLabel(state, updater) ?? (found ? t.availableRow(found.version) : t.installed(current))}>
      <SettingRow label={t.installed(current)} help={date ? t.lastCheck(date) : t.neverChecked}>
        <button type="button" className={`button${found && !busy ? " primary" : ""}`} disabled={!enabled || busy} onClick={() => void (installed ? updater.install() : updater.check("request"))}>
          {label}
        </button>
      </SettingRow>
      <SettingRow label={t.auto} help={enabled ? t.help(updater.name) : t.disabled}>
        <Switch label={t.auto} checked={auto} disabled={!enabled} onChange={(on) => updater.setAuto(on)} />
      </SettingRow>
    </SettingsSection>
  );
}
