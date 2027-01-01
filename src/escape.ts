import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

/** Du dessous vers le dessus, comme l'ordre d'affichage (`--z-…`), quel que soit l'ordre d'ouverture. */
const LEVELS = { screen: 0, dialog: 1, update: 2, progress: 3, menu: 4 };
export type EscapeLevel = keyof typeof LEVELS;

interface Layer {
  level: number;
  close: () => void;
}

/** Ce qui est ouvert et se ferme avec Échap, dans l'ordre d'ouverture. */
const layers: Layer[] = [];

/** Une progression bloquante (`useEscape(…, "progress")`) est-elle affichée ? */
const progressShown = () => layers.some((layer) => layer.level === LEVELS.progress);

/** Prévenus quand une progression apparaît ou disparaît, que l'app redessine ou non. */
const watchers = new Set<() => void>();
const notify = () => watchers.forEach((watcher) => watcher());

/* Écouté sur `document`, à la remontée : après le champ qui a le clavier (il garde Échap avec `preventDefault`),
   mais avant les écouteurs que l'app pose sur `window`, qui ne le voient plus. */
function onKeyDown(e: KeyboardEvent) {
  if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return;
  const top = layers.reduce((best, layer) => (layer.level >= best.level ? layer : best));
  // Consommé même si rien ne se ferme (opération en cours) : ce qui est derrière ne doit pas réagir
  e.preventDefault();
  e.stopPropagation();
  // Touche gardée enfoncée : une seule fermeture
  if (!e.repeat) top.close();
}

/** Échap ferme seulement ce qui est au-dessus. Déjà compris dans `Backdrop`, `SettingsPage` et `UpdateDialog` ; à utiliser pour un menu,
 *  un aperçu, un formulaire… `null` ou `false` : rien à fermer pour l'instant. */
export function useEscape(onClose: (() => void) | null | false | undefined, level: EscapeLevel = "dialog") {
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });
  const active = !!onClose;
  // Avant l'affichage : une progression protège ce qui est derrière dès qu'elle est visible
  useLayoutEffect(() => {
    if (!active) return;
    const layer: Layer = { level: LEVELS[level], close: () => latest.current && latest.current() };
    if (layers.push(layer) === 1) document.addEventListener("keydown", onKeyDown);
    if (level === "progress") notify();
    return () => {
      layers.splice(layers.indexOf(layer), 1);
      if (layers.length === 0) document.removeEventListener("keydown", onKeyDown);
      // Une fois la progression retirée de la page, pour pouvoir rendre le clavier
      if (level === "progress") queueMicrotask(notify);
    };
  }, [active, level]);
}

/** Derrière une progression bloquante, `box` reste visible mais ne reçoit ni clavier ni clic (`inert`). À la fin, le clavier
 *  revient où il était dans `box`, ou sur `main` s'il est donné ; `main` le prend aussi à l'ouverture.
 *  Interne : déjà compris dans `Backdrop`, `SettingsPage` et `UpdateDialog`. */
export function useInertBehindProgress(box: RefObject<HTMLElement | null>, active = true, main?: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = box.current;
    if (!active || !el) return;
    let focused: HTMLElement | null = null;
    const update = () => {
      const covered = progressShown();
      if (covered === el.hasAttribute("inert")) return;
      // Posé directement : React 18 ne connaît pas `inert`
      el.toggleAttribute("inert", covered);
      const current = document.activeElement;
      if (covered) {
        focused = current instanceof HTMLElement && el.contains(current) ? current : null;
        focused?.blur();
      } else if (main) {
        main.current?.focus();
      } else if (focused?.isConnected && (!current || current === document.body)) {
        focused.focus();
      }
    };
    if (!progressShown()) main?.current?.focus();
    update();
    watchers.add(update);
    return () => void watchers.delete(update);
  }, [active, box, main]);
}

/** Temps laissé à une tâche qui en enchaîne une autre, avec un bref instant sans progression. */
const SETTLE = 500;

/** Attend la fin d'une progression bloquante ; répond tout de suite s'il n'y en a pas. */
export async function progressOver(): Promise<void> {
  while (progressShown()) {
    await new Promise<void>((resolve) => {
      const watcher = () => {
        if (progressShown()) return;
        watchers.delete(watcher);
        resolve();
      };
      watchers.add(watcher);
    });
    await new Promise((resolve) => setTimeout(resolve, SETTLE));
  }
}
