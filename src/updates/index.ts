// Logique et textes des mises à jour, sans composant (une app sans lucide-react ni base.css peut s'en servir).
export { createUpdater, isBusy, progressLabel, useUpdater } from "./updater";
export type { CheckOrigin, Updater, UpdaterOptions, UpdaterState } from "./updater";
export { pluginBackend } from "./backend";
export type { FoundUpdate, UpdateBackend } from "./backend";
export { notesFor, parseNotes } from "../notes";
export type { Inline, NoteBlock } from "../notes";
export { updateLang, updateTexts } from "./texts";
export type { UpdateLang, UpdateTexts } from "./texts";
