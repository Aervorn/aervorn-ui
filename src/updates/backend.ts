// Ce que la logique commune attend de l'app pour chercher et installer : les plugins de Tauri le plus souvent,
// ou des commandes Rust propres à l'app.

export interface FoundUpdate {
  version: string;
  /** Notes de version, dans les deux langues (voir `notes.ts`). */
  notes: string;
}

export interface UpdateBackend {
  /** La version proposée, ou `null` si l'app est à jour. */
  check(): Promise<FoundUpdate | null>;
  /** Télécharge et installe la version trouvée, sans relancer l'app. `progress` : de 0 à 1, `null` si la taille est inconnue. */
  install(onProgress: (progress: number | null) => void, onDownloaded: () => void): Promise<void>;
  relaunch(): Promise<void>;
}

type DownloadEvent =
  | { event: "Started"; data: { contentLength?: number } }
  | { event: "Progress"; data: { chunkLength: number } }
  | { event: "Finished" };

/** Ce qu'on utilise de l'objet `Update` de `@tauri-apps/plugin-updater`. */
interface PluginUpdate {
  version: string;
  body?: string;
  downloadAndInstall(onEvent: (event: DownloadEvent) => void): Promise<void>;
  close(): Promise<void>;
}

/** Au-delà, la recherche échoue : sans limite, un serveur muet la bloquerait. */
const CHECK_TIMEOUT = 30_000;

/** Les plugins de Tauri : `pluginBackend(check, relaunch)`, importés de `plugin-updater` et de `plugin-process`. */
export function pluginBackend(check: (options: { timeout: number }) => Promise<PluginUpdate | null>, relaunch: () => Promise<void>): UpdateBackend {
  let pending: PluginUpdate | null = null;
  return {
    async check() {
      const found = await check({ timeout: CHECK_TIMEOUT });
      // L'ancienne proposition est remplacée : Rust peut l'oublier
      void pending?.close().catch(() => undefined);
      pending = found;
      return found && { version: found.version, notes: found.body ?? "" };
    },
    async install(onProgress, onDownloaded) {
      if (!pending) throw new Error("no update to install");
      let total = 0;
      let received = 0;
      await pending.downloadAndInstall((e) => {
        if (e.event === "Started") total = e.data.contentLength ?? 0;
        else if (e.event === "Progress") {
          received += e.data.chunkLength;
          onProgress(total > 0 ? Math.min(1, received / total) : null);
        } else onDownloaded();
      });
    },
    relaunch,
  };
}
