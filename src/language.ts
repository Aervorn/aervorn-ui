import { updateLang, type UpdateLang } from "./updates/texts";

let current = () => navigator.language;

/** Langue des textes fournis par la bibliothèque (hors mises à jour, qui ont leur propre option). */
export const setLanguage = (language: () => string) => void (current = language);

export const uiLanguage = (): UpdateLang => updateLang(current());
