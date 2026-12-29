// Logique et textes des mises à jour, sans composant (une app sans lucide-react ni base.css peut s'en servir).
export { createUpdater, useUpdater } from "./updater";
export type { CheckOrigin, Updater, UpdaterOptions, UpdaterState } from "./updater";
export { pluginBackend } from "./backend";
export type { FoundUpdate, UpdateBackend } from "./backend";
export { updateLang, updateTexts } from "./texts";
export type { UpdateLang, UpdateTexts } from "./texts";
