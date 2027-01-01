import { useEffect, useRef } from "react";

/** Un menu passe avant une boîte de dialogue, qui passe avant un écran, même s'ils s'ouvrent ensemble. */
const LEVELS = { screen: 0, dialog: 1, menu: 2 };
export type EscapeLevel = keyof typeof LEVELS;

interface Layer {
  level: number;
  close: () => void;
}

/** Ce qui est ouvert et se ferme avec Échap, dans l'ordre d'ouverture. */
const layers: Layer[] = [];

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

/** Échap ferme seulement ce qui est au-dessus. Déjà compris dans `Backdrop` et `SettingsPage` ; à utiliser pour un menu,
 *  un aperçu, un formulaire… `null` ou `false` : rien à fermer pour l'instant. */
export function useEscape(onClose: (() => void) | null | false | undefined, level: EscapeLevel = "dialog") {
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });
  const active = !!onClose;
  useEffect(() => {
    if (!active) return;
    const layer: Layer = { level: LEVELS[level], close: () => latest.current && latest.current() };
    if (layers.push(layer) === 1) document.addEventListener("keydown", onKeyDown);
    return () => {
      layers.splice(layers.indexOf(layer), 1);
      if (layers.length === 0) document.removeEventListener("keydown", onKeyDown);
    };
  }, [active, level]);
}
