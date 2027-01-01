// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Backdrop } from "../src/Backdrop";
import { useEscape } from "../src/escape";
import { SettingsPage } from "../src/settings";
import { createUpdater, UpdateDialog } from "../src";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let host: HTMLElement;

beforeEach(() => {
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const render = (node: ReactNode) => act(() => root.render(node));
const escape = (target: EventTarget = document.body, init: KeyboardEventInit = {}) =>
  act(() => void target.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, ...init })));
const Settings = ({ onClose }: { onClose: () => void }) => (
  <SettingsPage title="Réglages" done="Terminé" onClose={onClose}>
    {null}
  </SettingsPage>
);

describe("Échap", () => {
  it("ferme la boîte ouverte sur les réglages, puis les réglages", () => {
    const page = vi.fn();
    const about = vi.fn();
    render(<><Backdrop onClose={about}>À propos</Backdrop><Settings onClose={page} /></>);
    escape();
    expect([about.mock.calls.length, page.mock.calls.length]).toEqual([1, 0]);
    render(<><Settings onClose={page} /></>);
    escape();
    expect([about.mock.calls.length, page.mock.calls.length]).toEqual([1, 1]);
  });

  it("ferme seulement la boîte du dessus quand deux sont superposées", () => {
    const first = vi.fn();
    const second = vi.fn();
    const boxes = (both: boolean) => <><Backdrop key="1" onClose={first}>1</Backdrop>{both && <Backdrop key="2" onClose={second}>2</Backdrop>}</>;
    render(boxes(false));
    render(boxes(true));
    // Un nouveau rendu de la première ne la fait pas passer devant
    render(boxes(true));
    escape();
    expect([first.mock.calls.length, second.mock.calls.length]).toEqual([0, 1]);
    render(boxes(false));
    escape();
    expect([first.mock.calls.length, second.mock.calls.length]).toEqual([1, 1]);
  });

  it("ne ferme rien derrière une boîte qui refuse de se fermer", () => {
    const page = vi.fn();
    const app = vi.fn();
    window.addEventListener("keydown", app);
    render(<><Settings onClose={page} /><Backdrop onClose={() => undefined}>Ajout en cours</Backdrop></>);
    escape();
    window.removeEventListener("keydown", app);
    expect(page).not.toHaveBeenCalled();
    expect(app).not.toHaveBeenCalled();
  });

  it("laisse Échap au champ qui s'en sert", () => {
    const page = vi.fn();
    render(<><Settings onClose={page} /><input onKeyDown={(e) => e.key === "Escape" && e.preventDefault()} /></>);
    escape(host.querySelector("input")!);
    expect(page).not.toHaveBeenCalled();
  });

  it("ne ferme qu'une boîte si la touche reste enfoncée", () => {
    const close = vi.fn();
    render(<Backdrop onClose={close}>1</Backdrop>);
    escape(document.body, { repeat: true });
    expect(close).not.toHaveBeenCalled();
  });

  it("ferme un menu avant la boîte, et laisse passer la touche quand rien n'est ouvert", () => {
    const menu = vi.fn();
    const box = vi.fn();
    const app = vi.fn();
    const Menu = ({ open }: { open: boolean }) => (useEscape(open && menu, "menu"), null);
    render(<><Menu open /><Backdrop onClose={box}>1</Backdrop></>);
    escape();
    expect([menu.mock.calls.length, box.mock.calls.length]).toEqual([1, 0]);
    render(<Menu open={false} />);
    window.addEventListener("keydown", app);
    escape();
    window.removeEventListener("keydown", app);
    expect(app).toHaveBeenCalledTimes(1);
  });

  it("ferme la fenêtre de mise à jour avant la boîte qui est dessous, mais pas derrière une progression", async () => {
    const box = vi.fn();
    const updater = createUpdater({
      name: "Glypho", version: async () => "1.0.0", identifier: async () => "io.github.aervorn.glypho", dev: false, language: () => "fr", notify: () => undefined,
      backend: { check: async () => ({ version: "1.1.0", notes: "" }), install: async () => undefined, relaunch: async () => undefined },
    });
    const stop = updater.start();
    const layers = (busy: boolean) => <>{busy && <Progress />}<UpdateDialog updater={updater} /><Backdrop onClose={box}>1</Backdrop></>;
    render(layers(true));
    await act(async () => updater.check("request"));
    expect(updater.getState().dialogOpen).toBe(true);
    // Une progression bloquante retient la touche
    escape();
    expect(updater.getState().dialogOpen).toBe(true);
    render(layers(false));
    escape();
    expect(updater.getState().dialogOpen).toBe(false);
    expect(box).not.toHaveBeenCalled();
    escape();
    expect(box).toHaveBeenCalledTimes(1);
    stop();
  });
});

const Progress = () => {
  useEscape(() => undefined, "progress");
  return <div><button id="cancel">Annuler</button></div>;
};
/** Rendu, puis ce qui suit la disparition d'une progression */
const settle = async (node: ReactNode) => {
  render(node);
  await act(async () => undefined);
};

describe("derrière une progression bloquante", () => {
  const setup = () => {
    const install = vi.fn(async () => undefined);
    const relaunch = vi.fn(async () => undefined);
    const updater = createUpdater({
      name: "Glypho", version: async () => "1.0.0", identifier: async () => "io.github.aervorn.glypho", dev: false, language: () => "fr", notify: () => undefined,
      backend: { check: async () => ({ version: "1.1.0", notes: "" }), install, relaunch },
    });
    // Jamais redessinée par l'app : seul le paquet peut la mettre à jour
    const dialog = <UpdateDialog updater={updater} />;
    return { updater, install, relaunch, layers: (busy: boolean) => <>{dialog}{busy && <Progress />}</> };
  };
  const box = () => host.querySelector(".updates-backdrop")!;
  const main = () => box().querySelector(".primary");

  it("fenêtre de mise à jour ouverte avant la tâche : inerte, puis le clavier revient sur son bouton", async () => {
    const { updater, layers } = setup();
    const stop = updater.start();
    await settle(layers(false));
    await act(async () => updater.check("request"));
    expect(box().hasAttribute("inert")).toBe(false);
    expect(document.activeElement).toBe(main());
    await settle(layers(true));
    expect(box().hasAttribute("inert")).toBe(true);
    expect(document.activeElement).toBe(document.body);
    host.querySelector<HTMLElement>("#cancel")!.focus();
    await settle(layers(false));
    expect(box().hasAttribute("inert")).toBe(false);
    expect(document.activeElement).toBe(main());
    escape();
    expect(updater.getState().dialogOpen).toBe(false);
    stop();
  });

  it("fenêtre de mise à jour ouverte pendant la tâche : elle ne prend pas le clavier", async () => {
    const { updater, layers } = setup();
    const stop = updater.start();
    await settle(layers(true));
    const cancel = host.querySelector<HTMLElement>("#cancel")!;
    cancel.focus();
    await act(async () => updater.check("request"));
    expect(box().hasAttribute("inert")).toBe(true);
    expect(document.activeElement).toBe(cancel);
    await settle(layers(false));
    expect(document.activeElement).toBe(main());
    stop();
  });

  it("boîte et réglages : inertes, puis le clavier revient où il était", async () => {
    const layers = (busy: boolean) => <><Settings onClose={() => undefined} /><Backdrop onClose={() => undefined}><button id="delete">Supprimer</button></Backdrop>{busy && <Progress />}</>;
    await settle(layers(false));
    host.querySelector<HTMLElement>("#delete")!.focus();
    await settle(layers(true));
    expect(host.querySelectorAll(".backdrop[inert], .settings-page[inert]").length).toBe(2);
    expect(document.activeElement).toBe(document.body);
    await settle(layers(false));
    expect(host.querySelectorAll("[inert]").length).toBe(0);
    expect(document.activeElement?.id).toBe("delete");
  });

  it("la relance attend la fin de la tâche, même si deux tâches s'enchaînent", async () => {
    vi.useFakeTimers();
    const { updater, install, relaunch, layers } = setup();
    const stop = updater.start();
    await settle(layers(true));
    await act(async () => updater.check("request"));
    await act(async () => void updater.install());
    expect(install).toHaveBeenCalledTimes(1);
    await settle(layers(false));
    await act(async () => vi.advanceTimersByTimeAsync(200));
    await settle(layers(true));
    await act(async () => vi.advanceTimersByTimeAsync(5000));
    expect(relaunch).not.toHaveBeenCalled();
    await settle(layers(false));
    await act(async () => vi.advanceTimersByTimeAsync(600));
    expect(relaunch).toHaveBeenCalledTimes(1);
    stop();
    vi.useRealTimers();
  });
});

it("un clic à côté ferme la boîte, pas un clic dedans", () => {
  const close = vi.fn();
  render(<Backdrop onClose={close}><p>Texte</p></Backdrop>);
  const press = (el: Element) => act(() => void el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })));
  press(host.querySelector("p")!);
  expect(close).not.toHaveBeenCalled();
  press(host.querySelector(".backdrop")!);
  expect(close).toHaveBeenCalledTimes(1);
});
