import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as toast from "../src/toast";
import { updateReason } from "../src/updates/errors";
import { pluginBackend, type FoundUpdate, type UpdateBackend } from "../src/updates/backend";
import { updateTexts } from "../src/updates/texts";
import { CHECK_EVERY, createUpdater, FIRST_CHECK, progressLabel, RETRY_AFTER, TICK, type UpdaterOptions } from "../src/updates/updater";

const NEW: FoundUpdate = { version: "1.1.0", notes: "" };
const HOUR = RETRY_AFTER;
const store = new Map<string, string>();
let events: Record<string, () => void>;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-29T08:00:00Z") });
  store.clear();
  events = {};
  const target = { addEventListener: (n: string, f: () => void) => void (events[n] = f), removeEventListener: (n: string) => void delete events[n] };
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  vi.stubGlobal("document", { ...target, visibilityState: "visible" });
  vi.stubGlobal("window", target);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function app(options: Partial<UpdaterOptions> = {}, backend: Partial<UpdateBackend> = {}) {
  const check = vi.fn(backend.check ?? (async () => null as FoundUpdate | null));
  const install = vi.fn(backend.install ?? (async () => undefined));
  const relaunch = vi.fn(backend.relaunch ?? (async () => undefined));
  const toasts: string[] = [];
  const updater = createUpdater({
    name: "Glypho", version: async () => "1.0.0", identifier: async () => "io.github.aervorn.glypho", dev: false, language: () => "fr",
    notify: (text) => void toasts.push(text), ...options, backend: { check, install, relaunch },
  });
  return { updater, check, install, relaunch, toasts, state: updater.getState };
}
const after = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const offline = async () => {
  throw "error sending request for url (https://github.com/x)";
};

describe("recherche automatique", () => {
  it("cherche 4 s après chaque lancement, puis toutes les 24 h", async () => {
    store.set("updates.lastCheck", String(Date.now() - HOUR)); // lancement précédent, il y a une heure
    const { updater, check } = app();
    updater.start();
    await after(FIRST_CHECK - 1);
    expect(check).toHaveBeenCalledTimes(0);
    await after(1);
    expect(check).toHaveBeenCalledTimes(1);
    await after(CHECK_EVERY - TICK);
    expect(check).toHaveBeenCalledTimes(1);
    await after(2 * TICK);
    expect(check).toHaveBeenCalledTimes(2);
  });

  it("réessaie une heure après un échec, sans rien afficher", async () => {
    const { updater, check, toasts, state } = app({}, { check: offline });
    updater.start();
    await after(FIRST_CHECK);
    await after(HOUR - 2 * TICK);
    expect(check).toHaveBeenCalledTimes(1);
    await after(3 * TICK);
    expect(check).toHaveBeenCalledTimes(2);
    expect(toasts).toEqual([]);
    expect(state().phase).toBe("idle");
  });

  it("rattrape la veille du Mac au retour de la fenêtre", async () => {
    const { updater, check } = app();
    updater.start();
    await after(FIRST_CHECK);
    vi.setSystemTime(Date.now() + 2 * CHECK_EVERY); // les minuteries n'ont pas tourné
    events.focus();
    await after(0);
    expect(check).toHaveBeenCalledTimes(2);
  });

  it("n'ouvre jamais la fenêtre toute seule", async () => {
    const { updater, state, toasts } = app({}, { check: async () => NEW });
    updater.start();
    await after(FIRST_CHECK);
    expect(state()).toMatchObject({ found: NEW, dialogOpen: false });
    expect(toasts).toEqual([]);
  });

  it("se coupe, et le choix est gardé", async () => {
    const { updater, check } = app();
    updater.setAuto(false);
    updater.start();
    await after(3 * CHECK_EVERY);
    expect(check).not.toHaveBeenCalled();
    expect(app().state().auto).toBe(false);
    updater.setAuto(true);
    await after(0);
    expect(check).toHaveBeenCalledTimes(1);
  });

  it("reprend une seule fois le choix de l'ancienne version", async () => {
    app({ previousAuto: () => false }).updater.start();
    expect(store.get("updates.auto")).toBe("no");
    const next = app({ previousAuto: () => true });
    next.updater.start();
    expect(next.state().auto).toBe(false);
  });

  it("s'arrête et redémarre (React StrictMode)", async () => {
    const { updater, check } = app();
    updater.start()();
    updater.start();
    await after(FIRST_CHECK);
    expect(check).toHaveBeenCalledTimes(1);
  });
});

describe("versions qui ne se mettent pas à jour", () => {
  it.each([
    ["développement", { dev: true }],
    ["test", { identifier: async () => "io.github.aervorn.glypho.test" }],
  ])("%s : rien n'est cherché", async (_, options) => {
    const { updater, check, toasts, state } = app(options);
    updater.start();
    await after(CHECK_EVERY);
    await updater.check("request");
    expect(check).not.toHaveBeenCalled();
    expect(state()).toMatchObject({ enabled: false, current: "1.0.0" });
    expect(toasts).toEqual(["Désactivées en développement."]);
  });
});

describe("recherche demandée", () => {
  it("menu et Réglages : à jour est annoncé, une version trouvée ouvre la fenêtre", async () => {
    const a = app();
    await a.updater.check("request");
    expect(a.toasts).toEqual(["Glypho 1.0.0 est à jour."]);
    const b = app({}, { check: async () => NEW });
    await b.updater.check("request");
    expect(b.state().dialogOpen).toBe(true);
  });

  it("ligne : le résultat reste dans la ligne, un deuxième clic ouvre la fenêtre", async () => {
    const { updater, state, toasts, check } = app({}, { check: async () => NEW });
    await updater.check("row");
    expect(state().dialogOpen).toBe(false);
    await updater.check("row");
    expect(state().dialogOpen).toBe(true);
    expect(check).toHaveBeenCalledTimes(1);
    expect(toasts).toEqual([]);
  });

  it("l'ouverture de la fenêtre retire l'ancien message", async () => {
    const hide = vi.spyOn(toast, "hideToast");
    const check = vi.fn<() => Promise<FoundUpdate | null>>().mockImplementationOnce(offline).mockResolvedValue(NEW);
    const { updater, toasts, state } = app({}, { check });
    await updater.check("request");
    expect(toasts).toHaveLength(1);
    expect(hide).not.toHaveBeenCalled();
    await updater.check("request");
    expect(state().dialogOpen).toBe(true);
    expect(hide).toHaveBeenCalledTimes(1);
    hide.mockRestore();
  });

  it("rejoint la recherche automatique en cours, et annonce son résultat", async () => {
    let answer!: (found: FoundUpdate | null) => void;
    const { updater, check, toasts } = app({}, { check: () => new Promise((r) => (answer = r)) });
    updater.start();
    await after(FIRST_CHECK);
    const asked = updater.check("request");
    await after(0);
    answer(null);
    await asked;
    expect(check).toHaveBeenCalledTimes(1);
    expect(toasts).toEqual(["Glypho 1.0.0 est à jour."]);
  });

  it("une erreur s'affiche, et la version déjà trouvée reste proposée", async () => {
    const check = vi.fn<() => Promise<FoundUpdate | null>>().mockResolvedValueOnce(NEW).mockImplementation(offline);
    const a = app({}, { check });
    a.updater.start();
    await after(FIRST_CHECK);
    await after(CHECK_EVERY + TICK);
    expect(check).toHaveBeenCalledTimes(2);
    expect(a.state().found).toEqual(NEW);
    const b = app({}, { check: offline });
    await b.updater.check("row");
    expect(b.toasts).toEqual(["Impossible de rechercher les mises à jour : le serveur n'a pas répondu correctement. Vérifie ta connexion."]);
  });
});

describe("installation", () => {
  it("ferme la fenêtre, montre la progression, puis relance", async () => {
    let step!: Parameters<UpdateBackend["install"]>;
    let done!: () => void;
    const { updater, state, relaunch, install, toasts } = app({}, { check: async () => NEW, install: (...a) => ((step = a), new Promise<void>((r) => (done = r))) });
    await updater.check("request");
    const running = updater.install();
    await after(0);
    expect(state()).toMatchObject({ dialogOpen: false, phase: "downloading", percent: null });
    step[0](0.409);
    expect(state().percent).toBe(40);
    void updater.install(); // deuxième clic
    void updater.check("request");
    await after(0);
    expect(install).toHaveBeenCalledTimes(1);
    expect(state().dialogOpen).toBe(false);
    step[1]();
    expect(state().phase).toBe("installing");
    expect(relaunch).not.toHaveBeenCalled();
    done();
    await running;
    expect(relaunch).toHaveBeenCalledTimes(1);
    expect(toasts).toEqual(["Téléchargement de la mise à jour…"]);
  });

  it("échec : message, et la mise à jour reste proposée", async () => {
    const { updater, state, relaunch, toasts } = app({}, { check: async () => NEW, install: async () => Promise.reject("The signature verification failed") });
    await updater.check("request");
    await updater.install();
    expect(state()).toMatchObject({ phase: "idle", found: NEW });
    expect(relaunch).not.toHaveBeenCalled();
    expect(toasts.at(-1)).toBe("La mise à jour n'a pas été installée : sa signature n'est pas valide.");
  });

  it("enregistre avant de relancer, et ne relance pas si l'enregistrement échoue", async () => {
    const order: string[] = [];
    const ok = app({ beforeRelaunch: async () => void order.push("enregistré") }, { check: async () => NEW, relaunch: async () => void order.push("relancé") });
    await ok.updater.check("request");
    await ok.updater.install();
    expect(order).toEqual(["enregistré", "relancé"]);
    const ko = app({ beforeRelaunch: async () => Promise.reject(new Error("le disque est plein.")) }, { check: async () => NEW });
    await ko.updater.check("request");
    await ko.updater.install();
    expect(ko.relaunch).not.toHaveBeenCalled();
    expect(ko.toasts.at(-1)).toBe("La mise à jour est installée, mais Glypho n'a pas pu se relancer : le disque est plein. Clique ensuite sur « Relancer Glypho ».");
  });
});

describe("installée, à relancer", () => {
  it("relance sans retélécharger, et ne cherche plus rien entre-temps", async () => {
    let busy = true;
    const before = async () => {
      if (busy) throw new Error("un archivage est en cours.");
    };
    const { updater, state, check, install, relaunch, toasts } = app({ beforeRelaunch: before }, { check: async () => NEW });
    updater.start();
    await updater.check("request");
    await updater.install();
    expect(state()).toMatchObject({ phase: "idle", installed: true, found: NEW });
    expect(toasts.at(-1)).toBe("La mise à jour est installée, mais Glypho n'a pas pu se relancer : un archivage est en cours. Clique ensuite sur « Relancer Glypho ».");
    await after(2 * CHECK_EVERY);
    expect(check).toHaveBeenCalledTimes(1);
    await updater.check("request"); // menu
    expect(state().dialogOpen).toBe(true);
    busy = false;
    await updater.install();
    expect(install).toHaveBeenCalledTimes(1);
    expect(relaunch).toHaveBeenCalledTimes(1);
    expect(state()).toMatchObject({ phase: "relaunching", dialogOpen: false });
  });

  it("pareil si c'est la relance elle-même qui échoue", async () => {
    const { updater, state, install } = app({}, { check: async () => NEW, relaunch: async () => Promise.reject("boom") });
    await updater.check("request");
    await updater.install();
    await updater.install();
    expect(install).toHaveBeenCalledTimes(1);
    expect(state().installed).toBe(true);
  });

  it("la cause finit par un point avant la phrase suivante", async () => {
    const { updater, toasts } = app({}, { check: async () => NEW, relaunch: async () => Promise.reject("boom") });
    await updater.check("request");
    await updater.install();
    expect(toasts.at(-1)).toBe("La mise à jour est installée, mais Glypho n'a pas pu se relancer : erreur inattendue (boom). Clique ensuite sur « Relancer Glypho ».");
    expect(progressLabel(updater.getState(), updater)).toBe("Relancer Glypho");
    expect(updateTexts("en").relaunchError("Glypho", "the disk is full")).toMatch(/the disk is full\. Then click “Restart Glypho”\.$/);
  });
});

it("ouvrir la fenêtre retire le message de l'app, si elle a le sien", async () => {
  const clearNotify = vi.fn();
  const { updater } = app({ clearNotify }, { check: async () => NEW });
  await updater.check("row");
  expect(clearNotify).not.toHaveBeenCalled();
  await updater.check("row");
  expect(clearNotify).toHaveBeenCalledTimes(1);
});

describe("plugin de Tauri", () => {
  it("transmet notes et progression, et oublie l'ancienne proposition", async () => {
    const close = vi.fn(async () => undefined);
    const update = {
      version: "1.1.0", body: "notes", close,
      downloadAndInstall: async (on: (e: never) => void) => {
        for (const e of [{ event: "Started", data: { contentLength: 200 } }, { event: "Progress", data: { chunkLength: 50 } }, { event: "Finished" }]) on(e as never);
      },
    };
    const check = vi.fn(async () => update);
    const backend = pluginBackend(check, async () => undefined);
    expect(await backend.check()).toEqual({ version: "1.1.0", notes: "notes" });
    expect(check).toHaveBeenCalledWith({ timeout: 30_000 });
    const progress = vi.fn();
    const downloaded = vi.fn();
    await backend.install(progress, downloaded);
    expect(progress.mock.calls).toEqual([[0.25]]);
    expect(downloaded).toHaveBeenCalledTimes(1);
    await backend.check();
    expect(close).toHaveBeenCalledTimes(1);
  });
});

describe("causes d'erreur", () => {
  const t = updateTexts("fr-FR");
  it.each([
    ["error sending request for url (https://github.com/Aervorn/MacOS_Glypho/releases/latest/download/latest.json)", t.network],
    ["Could not fetch a valid release JSON from the remote", t.network],
    ["error decoding response body", t.network],
    ["operation timed out", t.network],
    ["`Download request failed with status: 404 Not Found`", t.network],
    ["The signature verification failed", t.signature],
    ["Invalid encoding in minisign data", t.signature],
    ["Invalid symbol 45, offset 0.", t.signature],
    ["The signature was created with a different key than the one provided", t.signature],
    ["No space left on device (os error 28)", t.file],
    ["failed to create temporary directory", t.file],
    ["invalid updater binary format", t.unexpected("invalid updater binary format")],
  ])("%s", (message, expected) => expect(updateReason(message, t)).toBe(expected));
});

it("les deux langues sont complètes, et une autre langue donne l'anglais", () => {
  expect(Object.keys(updateTexts("en"))).toEqual(Object.keys(updateTexts("fr")));
  expect(updateTexts("de").rest).toBe("Updates");
});
