import { useEffect } from "react";
import { RefreshCw } from "lucide-react";
import { UpdateNotes } from "../UpdateNotes";
import { updateLang } from "./texts";
import { useUpdater, type Updater } from "./updater";

/** Ligne du pied de la barre latérale, sous Réglages. */
export function UpdateRow({ updater }: { updater: Updater }) {
  const { enabled, current, phase, found, upToDate, percent } = useUpdater(updater);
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
  const busy = phase === "downloading" || phase === "installing";
  // Une version déjà trouvée reste proposée pendant la recherche automatique suivante
  const checking = phase === "checking" && !found;
  const label =
    phase === "downloading"
      ? t.downloading(percent)
      : phase === "installing"
        ? t.installing
        : found
          ? t.availableRow(found.version)
          : checking
            ? t.checking
            : upToDate
              ? t.upToDateRow(updater.name)
              : t.rest;
  return (
    <button type="button" className={`updates-row${found ? " available" : ""}`} disabled={busy || checking} title={t.installed(current)} onClick={() => void updater.check("row")}>
      {found ? <i className="updates-dot" /> : icon}
      <span className="updates-row-label">{label}</span>
      {!found && <span className="updates-row-version">{current}</span>}
    </button>
  );
}

/** Fenêtre « Mise à jour disponible » : à placer une fois, à la racine de l'app. Elle ne s'ouvre jamais toute seule. */
export function UpdateDialog({ updater }: { updater: Updater }) {
  const { found, current, dialogOpen } = useUpdater(updater);
  const open = dialogOpen && !!found;

  useEffect(() => {
    if (!open) return;
    // En capture : Échap ferme cette fenêtre, pas aussi les Réglages derrière
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      updater.closeDialog();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, updater]);

  if (!dialogOpen || !found) return null;
  const t = updater.texts();
  return (
    <div className="updates-backdrop" onMouseDown={(e) => e.target === e.currentTarget && updater.closeDialog()}>
      <div className="updates-dialog" role="dialog" aria-modal="true" aria-label={t.title}>
        <h2>{t.title}</h2>
        <p>{t.message(updater.name, found.version, current || "?")}</p>
        <UpdateNotes notes={found.notes} lang={updateLang(updater.language())} title={t.notes} />
        <div className="updates-actions">
          <button type="button" className="button" onClick={updater.closeDialog}>
            {t.later}
          </button>
          <button type="button" className="button primary" autoFocus onClick={() => void updater.install()}>
            {t.install}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Panneau « Mises à jour » des Réglages, carte comprise : en bas de la dernière colonne. */
export function UpdateSettings({ updater }: { updater: Updater }) {
  const { enabled, current, phase, found, percent, lastCheck, auto } = useUpdater(updater);
  const t = updater.texts();
  const date = lastCheck && new Date(lastCheck).toLocaleString(updateLang(updater.language()), { dateStyle: "medium", timeStyle: "short" });
  const label =
    phase === "downloading" ? t.downloading(percent) : phase === "installing" ? t.installing : found ? t.show : phase === "checking" ? t.checking : t.checkNow;
  const busy = phase === "downloading" || phase === "installing" || (phase === "checking" && !found);
  return (
    <section className="updates-panel">
      <h2>
        <RefreshCw size={17} strokeWidth={1.9} /> {t.rest}
      </h2>
      <div className="updates-group">
        <div className="updates-line">
          <span>{t.installed(current)}</span>
          <button type="button" className={`button${found && !busy ? " primary" : ""}`} disabled={!enabled || busy} onClick={() => void updater.check("request")}>
            {label}
          </button>
        </div>
        <label className="updates-toggle">
          <input type="checkbox" checked={auto} disabled={!enabled} onChange={(e) => updater.setAuto(e.target.checked)} />
          <span>{t.auto}</span>
        </label>
        <span className="updates-last muted">{date ? t.lastCheck(date) : t.neverChecked}</span>
        <p className="updates-help">{enabled ? t.help(updater.name) : t.disabled}</p>
      </div>
    </section>
  );
}
