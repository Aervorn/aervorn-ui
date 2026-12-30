// Textes des mises à jour, en français et en anglais : les mêmes dans toutes les apps, erreurs comprises.
// Une app ne les recopie pas dans ses propres traductions.

export type UpdateLang = "fr" | "en";

/** Une phrase suit la cause : elle doit finir par un point. */
const ended = (reason: string) => (/[.!?…]$/.test(reason.trim()) ? reason.trim() : `${reason.trim()}.`);

const fr = {
  // Barre latérale
  version: "Version",
  rest: "Mises à jour",
  checking: "Recherche…",
  upToDateRow: (app: string) => `${app} est à jour`,
  availableRow: (version: string) => `Mise à jour ${version}`,
  downloading: (percent: number | null) => (percent === null ? "Téléchargement…" : `Téléchargement… ${percent} %`),
  installing: "Installation…",
  relaunching: "Relance…",
  relaunch: (app: string) => `Relancer ${app}`,
  // Fenêtre
  title: "Mise à jour disponible",
  message: (app: string, version: string, current: string) => `${app} ${version} est disponible — tu as la ${current}.`,
  notes: "Nouveautés",
  later: "Plus tard",
  install: "Installer et relancer",
  installedTitle: "Mise à jour installée",
  installedMessage: (app: string, version: string) => `${app} ${version} est installée. Relance l'app pour l'utiliser.`,
  // Réglages
  installed: (version: string) => `Version ${version}`,
  auto: "Rechercher automatiquement les mises à jour",
  lastCheck: (date: string) => `Dernière recherche : ${date}`,
  neverChecked: "Aucune recherche pour l'instant.",
  checkNow: "Rechercher maintenant",
  show: "Voir la mise à jour",
  help: (app: string) =>
    `${app} cherche une nouvelle version à chaque lancement, puis toutes les 24 heures. Rien ne s'installe sans ton accord, et la signature de chaque mise à jour est vérifiée avant l'installation.`,
  disabled: "Désactivées en développement.",
  // Messages brefs
  downloadStarted: "Téléchargement de la mise à jour…",
  upToDate: (app: string, version: string) => `${app} ${version} est à jour.`,
  checkError: (reason: string) => `Impossible de rechercher les mises à jour : ${reason}`,
  installError: (reason: string) => `La mise à jour n'a pas été installée : ${reason}`,
  relaunchError: (app: string, reason: string) => `La mise à jour est installée, mais ${app} n'a pas pu se relancer : ${ended(reason)} Clique ensuite sur « Relancer ${app} ».`,
  // Causes
  network: "le serveur n'a pas répondu correctement. Vérifie ta connexion.",
  signature: "sa signature n'est pas valide.",
  file: "un fichier n'a pas pu être lu ou écrit.",
  unexpected: (detail: string) => `erreur inattendue (${detail})`,
};

export type UpdateTexts = typeof fr;

const en: UpdateTexts = {
  version: "Version",
  rest: "Updates",
  checking: "Checking…",
  upToDateRow: (app) => `${app} is up to date`,
  availableRow: (version) => `Update ${version}`,
  downloading: (percent) => (percent === null ? "Downloading…" : `Downloading… ${percent}%`),
  installing: "Installing…",
  relaunching: "Restarting…",
  relaunch: (app) => `Restart ${app}`,
  title: "Update available",
  message: (app, version, current) => `${app} ${version} is available — you have ${current}.`,
  notes: "What's new",
  later: "Later",
  install: "Install and restart",
  installedTitle: "Update installed",
  installedMessage: (app, version) => `${app} ${version} is installed. Restart the app to use it.`,
  installed: (version) => `Version ${version}`,
  auto: "Check for updates automatically",
  lastCheck: (date) => `Last checked: ${date}`,
  neverChecked: "Not checked yet.",
  checkNow: "Check now",
  show: "Show update",
  help: (app) =>
    `${app} checks for a new version each time it opens, then every 24 hours. Nothing is installed without your consent, and the signature of each update is verified before it is installed.`,
  disabled: "Disabled in development builds.",
  downloadStarted: "Downloading the update…",
  upToDate: (app, version) => `${app} ${version} is up to date.`,
  checkError: (reason) => `Couldn't check for updates: ${reason}`,
  installError: (reason) => `The update wasn't installed: ${reason}`,
  relaunchError: (app, reason) => `The update is installed, but ${app} couldn't restart: ${ended(reason)} Then click “Restart ${app}”.`,
  network: "the server didn't answer correctly. Check your connection.",
  signature: "its signature isn't valid.",
  file: "a file couldn't be read or written.",
  unexpected: (detail) => `unexpected error (${detail})`,
};

/** « fr-FR » compte comme « fr » ; toute autre langue donne l'anglais. */
export const updateLang = (language: string): UpdateLang => (language.toLowerCase().startsWith("fr") ? "fr" : "en");

export const updateTexts = (language: string): UpdateTexts => (updateLang(language) === "fr" ? fr : en);
