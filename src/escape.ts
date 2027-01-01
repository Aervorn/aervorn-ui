import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

/** Du dessous vers le dessus, comme l'ordre d'affichage (`--z-…`), quel que soit l'ordre d'ouverture. */
const LEVELS = { screen: 0, dialog: 1, update: 2, progress: 3, menu: 4 };
export type EscapeLevel = keyof typeof LEVELS;

interface Layer {
  level: number;
  close: () => void;
  /** `Backdrop`, `SettingsPage` et `UpdateDialog` seulement : ce qu'on rend inactif, ou ce qui reste seul actif. */
  box?: HTMLElement | null;
  /** Prend le clavier à l'ouverture ; sans lui, `box`. */
  main?: HTMLElement | null;
  /** Avait le clavier dans `box` quand une progression l'a recouverte. */
  focused?: HTMLElement | null;
}

/** Ce qui est ouvert et se ferme avec Échap, dans l'ordre d'ouverture. */
const layers: Layer[] = [];

/** Le plus haut ; à niveau égal, le dernier ouvert. */
const topOf = (list: Layer[]) => list.reduce<Layer | undefined>((best, layer) => (!best || layer.level >= best.level ? layer : best), undefined);

/** Une progression bloquante (`useEscape(…, "progress")`) est-elle affichée ? */
const progressShown = () => layers.some((layer) => layer.level === LEVELS.progress);

/** Prévenus quand une progression apparaît ou disparaît. */
const watchers = new Set<() => void>();
const notify = () => watchers.forEach((watcher) => watcher());

/** Une boîte ouverte dans un écran masqué ne bloque rien. */
const visible = (box: HTMLElement) => box.isConnected && !box.closest("[hidden]") && (box.checkVisibility?.() ?? true);
const isDialog = (layer: Layer) => !!layer.box && layer.level >= LEVELS.dialog;

/** Une boîte (`Backdrop`), la fenêtre de mise à jour ou une progression bloquante est-elle affichée ? Pour qu'un raccourci ou
 *  un menu de macOS (⌘ ,) ne change pas l'écran derrière elle. À appeler au moment de l'action, pas pendant le rendu. */
export const dialogShown = () => progressShown() || layers.some((layer) => isDialog(layer) && visible(layer.box!));

/** `box` est-elle au-dessus de tout le reste, menus et progressions compris ? */
export const onTop = (box: HTMLElement | null) => !!box && topOf(layers.filter((layer) => !layer.box || visible(layer.box)))?.box === box;

/** Valeur posée dans `inert` : l'attribut que l'app pose elle-même (vide) n'est jamais retiré. */
const MARK = "aervorn-ui";
const marked = new Set<HTMLElement>();

/** Tout ce qui entoure `box`, sauf les toasts : un `inert` les empêcherait d'être lus par VoiceOver. */
function around(box: HTMLElement): Set<HTMLElement> {
  const found = new Set<HTMLElement>();
  const add = (el: Element) => {
    if (!(el instanceof HTMLElement) || el.matches(".toast")) return;
    if (el.querySelector(".toast")) Array.from(el.children).forEach(add);
    else found.add(el);
  };
  for (let el = box; el !== document.body && el.parentElement; el = el.parentElement)
    for (const other of Array.from(el.parentElement.children)) if (other !== el) add(other);
  return found;
}

/** Ce qui apparaît ou change d'affichage autour d'une boîte ouverte. */
let observer: MutationObserver | undefined;
function observe() {
  observer?.disconnect();
  const boxes = layers.filter(isDialog);
  if (boxes.length === 0) return;
  observer ??= new MutationObserver(() => refresh());
  for (const { box } of boxes)
    for (let el = box!.parentElement; el; el = el.parentElement)
      observer.observe(el, { childList: true, attributes: true, attributeFilter: ["hidden", "class", "style"] });
}

/** Une seule chose répond à la fois, au clavier comme au clic (`inert`) :
 *  - une progression bloquante : les boîtes et les Réglages sont inactifs ;
 *  - sinon la boîte du dessus : tout le reste de la page est inactif ;
 *  - un menu ou un aperçu ouvert au-dessus d'elle (`useEscape`), dont on ne connaît pas l'élément : rien n'est inactif.
 *  `previous` : ce qui avait le clavier avant la boîte qui vient de se fermer. */
function refresh(previous?: Element | null) {
  const progress = progressShown();
  const top = topOf(layers.filter((layer) => !layer.box || visible(layer.box)));
  const alone = !progress && top && isDialog(top) ? top : undefined;
  const covered = progress ? new Set(layers.flatMap((layer) => layer.box ?? [])) : alone ? around(alone.box!) : new Set<HTMLElement>();

  const current = document.activeElement;
  if (progress) for (const layer of layers) if (current instanceof HTMLElement && layer.box?.contains(current)) layer.focused = current;
  for (const el of marked) {
    if (covered.has(el)) continue;
    if (el.getAttribute("inert") === MARK) el.removeAttribute("inert");
    marked.delete(el);
  }
  // Posé directement : React 18 ne connaît pas `inert`
  for (const el of covered) {
    if (el.hasAttribute("inert")) continue;
    el.setAttribute("inert", MARK);
    marked.add(el);
  }
  // WebKit laisse le clavier à un élément devenu inactif
  if (current instanceof HTMLElement && current.closest("[inert]")) current.blur();

  if (!progress && top?.box) {
    const { box, main, focused } = top;
    const back = [previous, focused].find((el) => el instanceof HTMLElement && box.contains(el)) as HTMLElement | undefined;
    top.focused = null;
    const now = document.activeElement;
    // `box` elle-même : posé par défaut, avant de savoir à quoi rendre le clavier
    if (alone && (!box.contains(now) || (now === box && back))) (main ?? back ?? box).focus({ preventScroll: true });
    else if (!alone && back && document.activeElement === document.body) back.focus({ preventScroll: true });
  }
  observe();
}

/* Écouté sur `document`, à la remontée : après le champ qui a le clavier (il garde Échap avec `preventDefault`),
   mais avant les écouteurs que l'app pose sur `window`, qui ne le voient plus. */
function onKeyDown(e: KeyboardEvent) {
  if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return;
  const top = topOf(layers)!;
  // Consommé même si rien ne se ferme (opération en cours) : ce qui est derrière ne doit pas réagir
  e.preventDefault();
  e.stopPropagation();
  // Touche gardée enfoncée : une seule fermeture
  if (!e.repeat) top.close();
}

/** Échap ferme seulement ce qui est au-dessus. Déjà compris dans `Backdrop`, `SettingsPage` et `UpdateDialog` ; à utiliser pour un menu,
 *  un aperçu, un formulaire… `null` ou `false` : rien à fermer pour l'instant. */
export function useEscape(onClose: (() => void) | null | false | undefined, level: EscapeLevel = "dialog") {
  useLayer(onClose, level);
}

/** `useEscape`, pour ce qui a un cadre connu : une boîte rend inactif ce qui est derrière, prend le clavier, et le rend en se
 *  fermant. Interne : déjà compris dans `Backdrop`, `SettingsPage` et `UpdateDialog`. */
export function useLayer(
  onClose: (() => void) | null | false | undefined,
  level: EscapeLevel,
  box?: RefObject<HTMLElement | null>,
  main?: RefObject<HTMLElement | null>,
) {
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });
  const active = !!onClose;
  // Lu pendant le rendu : un champ `autoFocus` de la boîte prend le clavier avant les effets
  const wasActive = useRef(false);
  const before = useRef<Element | null>(null);
  if (active && !wasActive.current) before.current = document.activeElement;
  wasActive.current = active;

  // Avant l'affichage : ce qui est derrière ne répond plus dès que la boîte ou la progression est visible
  useLayoutEffect(() => {
    if (!active) return;
    const layer: Layer = { level: LEVELS[level], close: () => latest.current && latest.current(), box: box?.current, main: main?.current };
    if (layers.push(layer) === 1) document.addEventListener("keydown", onKeyDown);
    refresh();
    if (level === "progress") notify();
    return () => {
      layers.splice(layers.indexOf(layer), 1);
      if (layers.length === 0) document.removeEventListener("keydown", onKeyDown);
      // Une fois retirée de la page, pour pouvoir rendre le clavier
      queueMicrotask(() => {
        const previous = isDialog(layer) ? before.current : null;
        refresh(previous);
        if (level === "progress") notify();
        if (previous instanceof HTMLElement && document.activeElement === document.body && !previous.closest("[inert]"))
          previous.focus({ preventScroll: true });
      });
    };
  }, [active, level, box, main]);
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
