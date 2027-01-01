import { useCallback, useEffect, useId, useRef, useState, type ComponentType, type ReactNode } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { Banner } from "./Banner";
import { useLayer } from "./escape";
import { showToast } from "./toast";

export interface SettingsPageProps {
  /** « Réglages », dans la langue de l'app. */
  title: string;
  /** « Terminé », dans la langue de l'app. */
  done: string;
  onClose: () => void;
  /** Sans barre latérale, les boutons rouge, jaune et vert de la fenêtre sont par-dessus l'en-tête : leur laisse la place. */
  windowButtons?: boolean;
  /** Une action des Réglages a échoué : bandeau sous l'en-tête, visible sections repliées et page défilée. Vide : rien. */
  error?: ReactNode;
  /** Croix du bandeau d'erreur : `label` est « Fermer », dans la langue de l'app ; `onClose` vide `error`. */
  errorClose?: { label: string; onClose: () => void };
  /** Les sections (`SettingsSection`, puis `UpdateSettings`). */
  children: ReactNode;
}

/** Écran des Réglages complet : en-tête qui déplace la fenêtre, « Terminé », Échap, et la colonne de sections qui défile.
 *  À placer dans un conteneur flex en colonne, à la place du contenu de l'app. */
export function SettingsPage({ title, done, onClose, windowButtons = false, error, errorClose, children }: SettingsPageProps) {
  const page = useRef<HTMLDivElement>(null);
  useLayer(onClose, "screen", page);
  return (
    <div className="settings-page" ref={page}>
      <header className={`settings-page-header${windowButtons ? " window-buttons" : ""}`} data-tauri-drag-region>
        <h1 data-tauri-drag-region>{title}</h1>
        <button type="button" className="button" onClick={onClose}>
          {done}
        </button>
      </header>
      {error && (
        <div className="settings-page-error">
          {errorClose ? (
            <Banner onClose={errorClose.onClose} closeLabel={errorClose.label}>
              {error}
            </Banner>
          ) : (
            <Banner>{error}</Banner>
          )}
        </div>
      )}
      <div className="settings-page-body">
        <SettingsList>{children}</SettingsList>
      </div>
    </div>
  );
}

/** Erreur des Réglages, à appeler dans l'écran qui affiche `SettingsPage` : `[error, report]`. `report(message)` après un échec,
 *  `report(null)` avant un nouvel essai. Si une tâche échoue une fois les Réglages fermés, le message passe par un toast. */
export function useSettingsError(): [error: string | null, report: (message: string | null) => void] {
  const [error, setError] = useState<string | null>(null);
  const shown = useRef(false);
  useEffect(() => {
    shown.current = true;
    return () => void (shown.current = false);
  }, []);
  const report = useCallback((message: string | null) => {
    if (shown.current) setError(message);
    else if (message) showToast(message);
  }, []);
  return [error, report];
}

/** Colonne centrée de sections dépliables. Déjà comprise dans `SettingsPage`. */
export function SettingsList({ children }: { children: ReactNode }) {
  return <div className="settings-list">{children}</div>;
}

const TINTS = {
  blue: "var(--settings-blue)",
  purple: "var(--settings-purple)",
  green: "var(--settings-green)",
  orange: "var(--settings-orange)",
  pink: "var(--settings-pink)",
  yellow: "var(--settings-yellow)",
  teal: "var(--settings-teal)",
  brown: "var(--settings-brown)",
  red: "var(--settings-red)",
  gray: "var(--settings-gray)",
};
const storageKey = (id: string) => `settings-section:${id}`;

function savedOpen(id: string, fallback: boolean) {
  try {
    const saved = localStorage.getItem(storageKey(id));
    return saved === null ? fallback : saved === "open";
  } catch {
    return fallback;
  }
}

export interface SettingsSectionProps {
  /** Nom stable de la section dans l'app : il sert à retenir si elle est ouverte. */
  id: string;
  icon: LucideIcon;
  title: string;
  /** Une couleur différente par section ; choix par sujet dans DESIGN.md. */
  tint?: keyof typeof TINTS;
  /** Suppressions définitives : bordure et titre rouges, icône rouge. */
  danger?: boolean;
  /** Valeurs essentielles, lisibles section repliée (« Sombre · Français »). */
  summary?: ReactNode;
  /** Ouverte tant que l'utilisateur ne l'a jamais repliée : réservé à la première section. */
  defaultOpen?: boolean;
  /** Déplie la section et la fait défiler à l'écran : pour un menu qui mène droit à elle. */
  reveal?: boolean;
  children: ReactNode;
}

export function SettingsSection({ id, icon: Icon, title, danger = false, tint = danger ? "red" : "blue", summary, defaultOpen = false, reveal = false, children }: SettingsSectionProps) {
  const [open, setOpen] = useState(() => reveal || savedOpen(id, defaultOpen));
  const section = useRef<HTMLElement>(null);
  const bodyId = useId();
  useEffect(() => {
    if (!reveal) return;
    setOpen(true);
    section.current?.scrollIntoView({ block: "start" });
  }, [reveal]);
  const toggle = () => {
    setOpen(!open);
    try {
      localStorage.setItem(storageKey(id), open ? "closed" : "open");
    } catch {
      /* stockage indisponible : l'état vaut jusqu'à la fermeture de l'écran */
    }
  };
  return (
    <section className={`settings-section${danger ? " danger" : ""}`} ref={section}>
      <h2>
        <button type="button" className="settings-section-head" aria-expanded={open} aria-controls={open ? bodyId : undefined} onClick={toggle}>
          <Icon size={17} strokeWidth={1.9} style={{ color: TINTS[tint] }} />
          <span className="settings-section-title">{title}</span>
          <span className="settings-section-summary">{open ? null : summary}</span>
          <ChevronRight className="settings-section-chevron" size={15} strokeWidth={2} />
        </button>
      </h2>
      {open && (
        <div className="settings-section-body" id={bodyId}>
          {children}
        </div>
      )}
    </section>
  );
}

/** Sous-titre en petites capitales, pour découper une section longue. */
export function SettingsGroup({ title }: { title: string }) {
  return <h3 className="settings-group">{title}</h3>;
}

/** Un réglage : nom et aide à gauche, commande à droite. */
export function SettingRow({ label, help, children }: { label: ReactNode; help?: ReactNode; children?: ReactNode }) {
  return (
    <div className="setting-row">
      <div className="setting-row-text">
        <div>{label}</div>
        {help && <div className="setting-row-help">{help}</div>}
      </div>
      {children}
    </div>
  );
}

export interface SettingsFormProps {
  /** Entrée ou le bouton ; la page n'est jamais rechargée. */
  onSubmit: () => void;
  /** Les boutons, au bout des champs : `<button className="button">Enregistrer</button>`. */
  action: ReactNode;
  help?: ReactNode;
  /** Des `SettingsField`. */
  children: ReactNode;
}

/** Plusieurs champs enregistrés ensemble, côte à côte. Un seul champ : un `SettingRow` dans un `<form>`. */
export function SettingsForm({ onSubmit, action, help, children }: SettingsFormProps) {
  return (
    <form
      className="settings-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <div className="settings-form-fields">
        {children}
        {action}
      </div>
      {help && <div className="setting-row-help">{help}</div>}
    </form>
  );
}

/** Un champ de `SettingsForm`, sous son nom. `width` : en pixels, pour un champ court ; les autres se partagent la place. */
export function SettingsField({ label, width, children }: { label: string; width?: number; children: ReactNode }) {
  return (
    <label className="settings-field" style={width === undefined ? undefined : { flex: "none", width }}>
      <span>{label}</span>
      {children}
    </label>
  );
}

export interface SwitchProps {
  /** Nom lu par VoiceOver : le même que celui de la ligne. */
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

export function Switch({ label, checked, disabled, onChange }: SwitchProps) {
  return (
    <button type="button" className="switch" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}

/** Une icône Lucide, ou un composant qui accepte `size` (et `strokeWidth`, s'il a un trait). */
type SegmentIcon = ComponentType<{ size?: number; strokeWidth?: number }>;

export interface SegmentedProps<T extends string | number> {
  /** Nom lu par VoiceOver : le même que celui de la ligne. */
  label: string;
  value: T;
  /** Avec une icône, elle seule s'affiche ; le libellé devient son infobulle et son nom pour VoiceOver. */
  options: readonly (readonly [value: T, label: string, icon?: SegmentIcon])[];
  disabled?: boolean;
  /** Toute la largeur disponible, en parts égales (un libellé trop long prend la place qu'il lui faut) : hors d'une ligne de réglage (panneau, fenêtre). */
  fill?: boolean;
  /** Texte à 12 px, icônes de 28 px de large : panneau étroit, barre de filtres ou d'outils ; pas dans les Réglages. */
  compact?: boolean;
  onChange: (value: T) => void;
}

/** Choix exclusif entre quelques options courtes ; au-delà de quatre, une liste déroulante. */
export function Segmented<T extends string | number>({ label, value, options, disabled, fill, compact, onChange }: SegmentedProps<T>) {
  return (
    <div className={`segmented${fill ? " fill" : ""}${compact ? " compact" : ""}`} role="group" aria-label={label}>
      {options.map(([v, text, Icon]) => (
        <button
          key={v}
          type="button"
          className={[v === value && "selected", Icon && "icon-only"].filter(Boolean).join(" ")}
          aria-pressed={v === value}
          aria-label={Icon && text}
          title={Icon && text}
          disabled={disabled}
          onClick={() => onChange(v)}
        >
          {Icon ? <Icon size={14} strokeWidth={1.75} /> : text}
        </button>
      ))}
    </div>
  );
}

export interface NumberFieldProps {
  /** Nom lu par VoiceOver : le même que celui de la ligne. */
  label: string;
  value: number;
  min: number;
  max: number;
  disabled?: boolean;
  /** Reçoit seulement des nombres entiers entre `min` et `max`, à chaque frappe valable. */
  onChange: (value: number) => void;
}

/** Petit nombre entier (64 px). Le champ peut être vidé avant de retaper ; une saisie refusée laisse place à `value` en le quittant. */
export function NumberField({ label, value, min, max, disabled, onChange }: NumberFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="number"
      className="number-field"
      aria-label={label}
      min={min}
      max={max}
      disabled={disabled}
      value={draft ?? value}
      onBlur={() => setDraft(null)}
      onChange={(e) => {
        const text = e.target.value;
        setDraft(text);
        const next = Number(text);
        // Vide vaudrait 0
        if (text !== "" && Number.isInteger(next) && next >= min && next <= max && next !== value) onChange(next);
      }}
    />
  );
}

export interface SelectProps<T extends string | number> {
  /** Nom lu par VoiceOver : le même que celui de la ligne. */
  label: string;
  value: T;
  /** Doit contenir `value` : sinon la liste montre un autre choix que le réglage actuel. */
  options: readonly (readonly [value: T, label: string])[];
  disabled?: boolean;
  /** Pour des choix longs (« 31 déc. 2026, 18:30 · nom du Mac »). */
  wide?: boolean;
  onChange: (value: T) => void;
}

/** Liste déroulante de macOS, à placer dans un `SettingRow`. */
export function Select<T extends string | number>({ label, value, options, disabled, wide, onChange }: SelectProps<T>) {
  return (
    <select
      className={wide ? "wide" : undefined}
      aria-label={label}
      value={String(value)}
      disabled={disabled}
      onChange={(e) => {
        // Un <select> ne renvoie que du texte : on retrouve la valeur d'origine (un nombre reste un nombre)
        const picked = options.find(([v]) => String(v) === e.target.value);
        if (picked) onChange(picked[0]);
      }}
    >
      {options.map(([v, text]) => (
        <option key={v} value={String(v)}>
          {text}
        </option>
      ))}
    </select>
  );
}

export interface ChecklistProps<T extends string | number> {
  label: string;
  /** Éléments cochés. */
  value: readonly T[];
  options: readonly (readonly [value: T, label: string])[];
  onChange: (value: T[]) => void;
}

/** Choix de plusieurs éléments dans une liste : sur toute la largeur, entre deux lignes de réglage. */
export function Checklist<T extends string | number>({ label, value, options, onChange }: ChecklistProps<T>) {
  return (
    <div className="settings-checklist" role="group" aria-label={label}>
      <span>{label}</span>
      <div className="settings-checklist-items">
        {options.map(([v, text]) => (
          <label key={v}>
            <input type="checkbox" checked={value.includes(v)} onChange={(e) => onChange(e.target.checked ? [...value, v] : value.filter((x) => x !== v))} />
            {text}
          </label>
        ))}
      </div>
    </div>
  );
}

/** Pastille d'état, à droite d'une ligne : « Installé », « Inactive »… Elle informe, elle ne se clique pas. */
export function StatusPill({ tone = "neutral", children }: { tone?: "success" | "warning" | "danger" | "neutral"; children: ReactNode }) {
  return <span className={`status-pill ${tone}`}>{children}</span>;
}
