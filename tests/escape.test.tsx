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
    const Progress = () => (useEscape(() => undefined, "progress"), null);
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

it("un clic à côté ferme la boîte, pas un clic dedans", () => {
  const close = vi.fn();
  render(<Backdrop onClose={close}><p>Texte</p></Backdrop>);
  const press = (el: Element) => act(() => void el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })));
  press(host.querySelector("p")!);
  expect(close).not.toHaveBeenCalled();
  press(host.querySelector(".backdrop")!);
  expect(close).toHaveBeenCalledTimes(1);
});
