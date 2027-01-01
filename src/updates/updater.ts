import { useSyncExternalStore } from "react";
import { errorText } from "../errors";
import { progressOver } from "../escape";
import { hideToast, showToast } from "../toast";
import type { FoundUpdate, UpdateBackend } from "./backend";
import { updateReason } from "./errors";
import { updateTexts, type UpdateTexts } from "./texts";

// Mises à jour : la même logique dans toutes les apps (règles dans DESIGN.md). Une app crée un seul `updater`, appelle
// `start()` au lancement, puis place `UpdateRow`, `UpdateDialog` et `UpdateSettings`.

export interface UpdaterState {
  /** `false` en développement et dans les versions de test : rien n'est cherché ni installé. */
  enabled: boolean;
  /** Version installée ; vide tant que Tauri n'a pas répondu. */
  current: string;
  phase: "idle" | "checking" | "downloading" | "installing" | "relaunching";
  /** La version proposée ; elle le reste si une recherche ou une installation échoue. */
  found: FoundUpdate | null;
  /** La version proposée est installée, mais la relance n'a pas eu lieu : il ne reste qu'à relancer. */
  installed: boolean;
  /** La dernière recherche réussie n'a rien trouvé. */
  upToDate: boolean;
  /** Téléchargement, en pour cent (`null` : taille inconnue). */
  percent: number | null;
  /** Dernière recherche réussie (ms), gardée d'un lancement à l'autre. */
  lastCheck: number | null;
  auto: boolean;
  dialogOpen: boolean;
}

/** D'où vient la recherche.
 *  - `auto` : seule la ligne de la barre latérale change, une erreur reste silencieuse ;
 *  - `row` (la ligne) : pareil, mais une erreur s'affiche ;
 *  - `request` (menu, Réglages) : le résultat est toujours annoncé, et une version trouvée ouvre la fenêtre. */
export type CheckOrigin = "auto" | "row" | "request";

export interface UpdaterOptions {
  /** Nom de l'app, tel qu'il s'affiche. */
  name: string;
  backend: UpdateBackend;
  /** `getVersion` de `@tauri-apps/api/app`. */
  version: () => Promise<string>;
  /** `getIdentifier` de `@tauri-apps/api/app` : une app dont l'identifiant finit par `.test` ne cherche rien. */
  identifier: () => Promise<string>;
  /** `import.meta.env.DEV` : une app de développement ne doit pas se remplacer par la version publiée. */
  dev: boolean;
  /** Langue actuelle de l'interface, relue à chaque affichage : `() => i18n.language`. */
  language: () => string;
  /** Appelée après l'installation, juste avant la relance (enregistrer un document ouvert…). Une erreur annule la relance, que
   *  l'interface propose alors de refaire sans rien télécharger ;
   *  son message s'affiche tel quel, dans la langue de l'interface. */
  beforeRelaunch?: () => Promise<void>;
  /** Choix « Rechercher automatiquement » d'une version antérieure à cette bibliothèque, repris une seule fois. */
  previousAuto?: () => boolean | null | undefined;
  /** Message bref ; le toast commun par défaut. */
  notify?: (text: string) => void;
  /** Retire le message affiché, à l'ouverture de la fenêtre : à fournir avec `notify`. */
  clearNotify?: () => void;
}

export interface Updater {
  readonly name: string;
  getState(): UpdaterState;
  subscribe(listener: () => void): () => void;
  texts(): UpdateTexts;
  language(): string;
  /** Au lancement de l'app ; renvoie de quoi tout arrêter (à rendre au `useEffect`). */
  start(): () => void;
  check(origin: CheckOrigin): Promise<void>;
  /** Recherche automatique, seulement si c'est l'heure. Pour une app dont la fenêtre reste fermée longtemps. */
  checkIfDue(): void;
  /** Installe la version trouvée puis relance l'app ; si elle est déjà installée, relance seulement. */
  install(): Promise<void>;
  setAuto(on: boolean): void;
  openDialog(): void;
  closeDialog(): void;
}

export const FIRST_CHECK = 4_000;
export const CHECK_EVERY = 24 * 60 * 60 * 1000;
export const RETRY_AFTER = 60 * 60 * 1000;
/** L'heure est relue régulièrement : une minuterie de 24 h ne compterait pas la veille du Mac. */
export const TICK = 5 * 60 * 1000;

const AUTO = "updates.auto";
const LAST = "updates.lastCheck";

// Le stockage peut être indisponible : le réglage vaut alors pour cette session
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* rien à faire */
  }
}

/** Une installation ou une relance est en cours : plus rien ne répond jusqu'à la fin. */
export const isBusy = ({ phase }: UpdaterState) => phase !== "idle" && phase !== "checking";

/** Ce que montrent la ligne et le bouton des Réglages pendant l'installation et tant qu'il reste à relancer ; sinon `null`. */
export function progressLabel({ phase, percent, installed }: UpdaterState, updater: Updater): string | null {
  const t = updater.texts();
  if (phase === "downloading") return t.downloading(percent);
  if (phase === "installing") return t.installing;
  if (phase === "relaunching") return t.relaunching;
  return installed ? t.relaunch(updater.name) : null;
}

const RANK: Record<CheckOrigin, number> = { auto: 0, row: 1, request: 2 };

export function createUpdater(options: UpdaterOptions): Updater {
  const { name, backend, language, notify = showToast, clearNotify = hideToast } = options;
  const texts = () => updateTexts(language());

  let state: UpdaterState = {
    enabled: !options.dev,
    current: "",
    phase: "idle",
    found: null,
    installed: false,
    upToDate: false,
    percent: null,
    lastCheck: Number(read(LAST)) || null,
    auto: read(AUTO) !== "no",
    dialogOpen: false,
  };
  const listeners = new Set<() => void>();
  const set = (next: Partial<UpdaterState>) => {
    // Un ancien message (l'échec de la recherche précédente…) resterait par-dessus la fenêtre
    if (next.dialogOpen && !state.dialogOpen) clearNotify();
    state = { ...state, ...next };
    listeners.forEach((l) => l());
  };

  /** Version installée et version de test : lues une fois, avant la première recherche. */
  let ready: Promise<void> | null = null;
  const prepare = () =>
    (ready ??= Promise.all([options.version().catch(() => ""), options.identifier().catch(() => "")]).then(([current, identifier]) =>
      set({ current, enabled: state.enabled && !identifier.endsWith(".test") }),
    ));

  /** Recherche en cours, et sa demande la plus visible : un clic pendant une recherche automatique attend le même résultat. */
  let search: Promise<void> | null = null;
  let origin: CheckOrigin = "auto";
  /** Depuis ce lancement seulement : chaque lancement fait sa recherche. */
  let lastSuccess: number | null = null;
  let lastAttempt: number | null = null;

  async function run() {
    lastAttempt = Date.now();
    set({ phase: "checking" });
    try {
      const found = await backend.check();
      lastSuccess = Date.now();
      write(LAST, String(lastSuccess));
      const asked = origin === "request";
      set({ phase: "idle", found, upToDate: !found, lastCheck: lastSuccess, dialogOpen: !!found && (asked || state.dialogOpen) });
      if (!found && asked) notify(texts().upToDate(name, state.current));
    } catch (e) {
      set({ phase: "idle" });
      if (origin !== "auto") notify(texts().checkError(updateReason(e, texts())));
    }
  }

  async function check(from: CheckOrigin) {
    await prepare();
    if (!state.enabled) {
      if (from === "request") notify(texts().disabled);
      return;
    }
    if (isBusy(state)) return;
    if (from !== "auto" && state.found) return set({ dialogOpen: true });
    // Installée mais pas relancée : la version en cours est périmée, chercher proposerait la même
    if (state.installed) return;
    if (search) {
      if (RANK[from] > RANK[origin]) origin = from;
      return search;
    }
    origin = from;
    search = run().finally(() => (search = null));
    return search;
  }

  function checkIfDue() {
    if (!state.auto || search || state.installed) return;
    const now = Date.now();
    if (lastSuccess !== null && now - lastSuccess < CHECK_EVERY) return;
    if (lastAttempt !== null && now - lastAttempt < RETRY_AFTER) return;
    void check("auto");
  }

  async function install() {
    if (isBusy(state)) return;
    set({ dialogOpen: false });
    if (state.installed) return relaunch();
    // Une recherche automatique peut finir au même moment : elle remplace la version proposée
    if (search) await search;
    if (!state.found || state.phase !== "idle") return;
    set({ phase: "downloading", percent: null });
    notify(texts().downloadStarted);
    try {
      await backend.install(
        (progress) => {
          const percent = progress === null ? null : Math.floor(progress * 100);
          if (percent !== state.percent) set({ percent });
        },
        () => set({ phase: "installing" }),
      );
    } catch (e) {
      set({ phase: "idle", percent: null });
      notify(texts().installError(updateReason(e, texts())));
      return;
    }
    set({ installed: true });
    return relaunch();
  }

  async function relaunch() {
    set({ phase: "relaunching" });
    const notRelaunched = (reason: string) => {
      set({ phase: "idle", percent: null });
      notify(texts().relaunchError(name, reason));
    };
    // Une tâche longue a pu commencer pendant le téléchargement : la relance la couperait
    await progressOver();
    try {
      await options.beforeRelaunch?.();
    } catch (e) {
      return notRelaunched(errorText(e)); // message de l'app, déjà lisible
    }
    try {
      await backend.relaunch();
    } catch (e) {
      notRelaunched(updateReason(e, texts()));
    }
  }

  let stop: (() => void) | null = null;
  function start() {
    if (stop) return stop;
    if (read(AUTO) === null) {
      const previous = options.previousAuto?.();
      if (typeof previous === "boolean") setAuto(previous, false);
    }
    void prepare();
    const first = setTimeout(checkIfDue, FIRST_CHECK);
    const timer = setInterval(checkIfDue, TICK);
    // Une fenêtre masquée peut voir ses minuteries ralenties : on regarde aussi l'heure quand elle revient
    const back = () => {
      if (lastAttempt !== null && document.visibilityState === "visible") checkIfDue();
    };
    document.addEventListener("visibilitychange", back);
    window.addEventListener("focus", back);
    stop = () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("focus", back);
      stop = null;
    };
    return stop;
  }

  function setAuto(auto: boolean, checkNow = true) {
    write(AUTO, auto ? "yes" : "no");
    set({ auto });
    if (auto && checkNow) checkIfDue();
  }

  return {
    name,
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    texts,
    language,
    start,
    check,
    checkIfDue,
    install,
    setAuto: (on) => setAuto(on),
    openDialog: () => state.found && !isBusy(state) && set({ dialogOpen: true }),
    closeDialog: () => set({ dialogOpen: false }),
  };
}

/** L'état des mises à jour, dans un composant React. */
export const useUpdater = (updater: Updater): UpdaterState => useSyncExternalStore(updater.subscribe, updater.getState);
