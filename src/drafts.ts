import { useEffect, useState } from "react";

const drafts = new Set<symbol>();

/** Signale une saisie qui n'est pas encore enregistrée, tant que `active` est vrai. Déjà compris dans `<Dialog dirty>`. */
export function useDraft(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const draft = Symbol();
    drafts.add(draft);
    return () => void drafts.delete(draft);
  }, [active]);
}

/** Une saisie est-elle en cours quelque part ? Pour `beforeRelaunch`, à appeler au moment de l'action. */
export const hasDraft = () => drafts.size > 0;

/** Vrai dès que `values` n'est plus ce qu'il était à l'ouverture ; remettre la valeur d'origine l'annule.
 *  À appeler dans ce qui s'ouvre et se ferme avec la saisie : l'état de départ est celui du premier rendu. */
export function useDirty(values: unknown): boolean {
  const now = JSON.stringify(values);
  const [initial] = useState(now);
  return now !== initial;
}
