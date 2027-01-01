// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Backdrop } from "../src/Backdrop";
import { dialogShown, useEscape } from "../src/escape";
import { NumberField, Segmented, SettingsPage } from "../src/settings";
import { Banner, createUpdater, hasDraft, hideToast, SettingsField, SettingsForm, setupUi, useDirty, useSettingsError, Dialog, showToast, Toaster, UpdateDialog } from "../src";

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
    // Les réglages restent inactifs : la boîte est encore ouverte devant eux
    expect(host.querySelector(".backdrop")!.hasAttribute("inert")).toBe(false);
    expect(host.querySelector(".settings-page")!.hasAttribute("inert")).toBe(true);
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

describe("derrière une boîte", () => {
  const Box = ({ id, children }: { id: string; children?: ReactNode }) => <Backdrop onClose={() => undefined}><div id={id}><button>OK</button>{children}</div></Backdrop>;
  const inert = (selector: string) => !!host.querySelector(selector)!.closest("[inert]");
  const focus = (selector: string) => host.querySelector<HTMLElement>(selector)!.focus();

  it("tout est inactif, même autour de l'écran qui contient la boîte, puis le clavier revient où il était", async () => {
    const app = (open: boolean) => <div><nav><button id="nav">Menu</button></nav><main><button id="open">Ouvrir</button>{open && <Box id="box" />}</main></div>;
    await settle(app(false));
    focus("#open");
    await settle(app(true));
    expect([inert("#nav"), inert("#open"), inert("#box")]).toEqual([true, true, false]);
    expect(document.activeElement?.className).toBe("backdrop");
    await settle(app(false));
    expect([inert("#nav"), inert("#open")]).toEqual([false, false]);
    expect(document.activeElement?.id).toBe("open");
  });

  it("le champ `autoFocus` garde le clavier, rendu ensuite à ce qui l'avait avant", async () => {
    const app = (open: boolean) => <><input id="search" />{open && <Backdrop onClose={() => undefined}><input id="name" autoFocus /></Backdrop>}</>;
    await settle(app(false));
    focus("#search");
    await settle(app(true));
    expect(document.activeElement?.id).toBe("name");
    await settle(app(false));
    expect(document.activeElement?.id).toBe("search");
  });

  it("deux boîtes : seule celle du dessus répond", async () => {
    const app = (second: boolean) => <><Box id="one" />{second && <Box id="two" />}</>;
    await settle(app(false));
    focus("#one button");
    await settle(app(true));
    expect([inert("#one"), inert("#two")]).toEqual([true, false]);
    await settle(app(false));
    expect(inert("#one")).toBe(false);
    expect(document.activeElement).toBe(host.querySelector("#one button"));
  });

  it("un menu ouvert depuis la boîte répond", async () => {
    const Menu = () => (useEscape(() => undefined, "menu"), <div id="menu" />);
    await settle(<><Box id="box" /><Menu /></>);
    expect([inert("#menu"), inert("#box")]).toEqual([false, false]);
  });

  it("ce qui apparaît ensuite est inactif aussi, sauf un toast", async () => {
    const app = (late: boolean) => <><Box id="box" />{late && <p id="late" />}<Toaster /></>;
    await settle(app(false));
    await settle(app(true));
    act(() => showToast("Copié"));
    await act(async () => undefined);
    expect([inert("#late"), inert(".toast")]).toEqual([true, false]);
  });

  it("ne bloque rien depuis un écran masqué", async () => {
    const app = (hidden: boolean) => <><nav id="nav" /><div hidden={hidden}><Box id="box" /></div></>;
    await settle(app(true));
    expect([inert("#nav"), dialogShown()]).toEqual([false, false]);
    await settle(app(false));
    expect([inert("#nav"), dialogShown()]).toEqual([true, true]);
  });

  it("garde l'`inert` posé par l'app pendant une progression lancée depuis la boîte", async () => {
    const app = (busy: boolean, open: boolean) => <><div id="grid" inert={busy} />{open && <Box id="box" />}{busy && <Progress />}</>;
    await settle(app(false, true));
    await settle(app(true, true));
    expect([inert("#grid"), inert("#box"), inert("#cancel")]).toEqual([true, true, false]);
    await settle(app(true, false));
    expect(inert("#grid")).toBe(true);
    await settle(app(false, false));
    expect(inert("#grid")).toBe(false);
    // Boîte fermée au moment même où la progression commence
    await settle(app(false, true));
    await settle(app(true, false));
    expect([inert("#grid"), inert("#cancel")]).toEqual([true, false]);
  });

  it("dialogShown : une boîte ou une progression, pas un écran ni un menu", async () => {
    const Menu = () => (useEscape(() => undefined, "menu"), null);
    await settle(<><Settings onClose={() => undefined} /><Menu /></>);
    expect(dialogShown()).toBe(false);
    await settle(<Box id="box" />);
    expect(dialogShown()).toBe(true);
    await settle(<Progress />);
    expect(dialogShown()).toBe(true);
    await settle(null);
    expect(dialogShown()).toBe(false);
  });
});

it("champ de nombre : se vide, refuse ce qui est hors limites, et reprend la valeur en le quittant", () => {
  const change = vi.fn();
  render(<NumberField label="À garder" value={20} min={0} max={100} onChange={change} />);
  const input = host.querySelector("input")!;
  const type = (text: string) =>
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, text);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  for (const text of ["", "150", "-1", "2.5"]) {
    type(text);
    expect(input.value).toBe(text);
  }
  expect(change).not.toHaveBeenCalled();
  type("50");
  expect(change.mock.calls).toEqual([[50]]);
  act(() => (input.focus(), input.blur()));
  expect(input.value).toBe("20");
});

it("erreur des réglages : annoncée, hors de la partie qui défile", () => {
  const page = (error?: string) => <SettingsPage title="Réglages" done="Terminé" onClose={() => undefined} error={error}>{null}</SettingsPage>;
  render(page());
  expect(host.querySelector("[role=alert]")).toBeNull();
  render(page("Dossier introuvable."));
  const alert = host.querySelector("[role=alert]")!;
  expect([alert.textContent, alert.closest(".settings-page-body")]).toEqual(["Dossier introuvable.", null]);
});

it("un clic à côté ferme la boîte, pas un clic dedans", () => {
  const close = vi.fn();
  render(<Backdrop onClose={close}><p>Texte</p></Backdrop>);
  const press = (el: Element) => act(() => void el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })));
  press(host.querySelector("p")!);
  expect(close).not.toHaveBeenCalled();
  const event = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
  act(() => void host.querySelector(".backdrop")!.dispatchEvent(event));
  expect(close).toHaveBeenCalledTimes(1);
  // Le navigateur ne retire pas le clavier à ce qui vient de le prendre
  expect(event.defaultPrevented).toBe(true);
});

describe("Dialog", () => {
  const press = (el: Element) => act(() => void el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })));
  const submit = () => act(() => host.querySelector<HTMLFormElement>("form")!.requestSubmit());

  it("verrouillée : ne se ferme pas et n'envoie rien, et ce qui est derrière ne se ferme pas non plus", () => {
    const close = vi.fn();
    const send = vi.fn();
    const page = vi.fn();
    const app = (locked: boolean) => <><Settings onClose={page} /><Dialog label="Renommer" locked={locked} onClose={close} onSubmit={send}><input /></Dialog></>;
    render(app(true));
    escape();
    press(host.querySelector(".backdrop")!);
    submit();
    expect([close.mock.calls.length, send.mock.calls.length, page.mock.calls.length]).toEqual([0, 0, 0]);
    render(app(false));
    submit();
    escape();
    press(host.querySelector(".backdrop")!);
    expect([close.mock.calls.length, send.mock.calls.length, page.mock.calls.length]).toEqual([2, 1, 0]);
  });

  it("a un nom pour VoiceOver, garde la classe de l'app, et n'est un formulaire qu'avec `onSubmit`", () => {
    render(<Dialog label="À propos" className="about-dialog" width={380} onClose={() => undefined}>…</Dialog>);
    const box = host.querySelector<HTMLElement>("[role=dialog]")!;
    expect([box.tagName, box.getAttribute("aria-label"), box.getAttribute("aria-modal"), box.className, box.style.width]).toEqual(["DIV", "À propos", "true", "dialog about-dialog", "380px"]);
  });
});

it("bandeau : rôle selon la couleur, croix seulement s'il peut être fermé", () => {
  const close = vi.fn();
  render(<Banner title="code 5">Échec</Banner>);
  expect(host.querySelector("[role=alert]")!.getAttribute("title")).toBe("code 5");
  expect([host.querySelector("[role=alert]")!.textContent, host.querySelector("button")]).toEqual(["Échec", null]);
  render(<Banner tone="warning" onClose={close} closeLabel="Fermer">À régler</Banner>);
  expect(host.querySelector("[role=status].warning")).not.toBeNull();
  act(() => host.querySelector<HTMLButtonElement>("button[aria-label=Fermer]")!.click());
  expect(close).toHaveBeenCalledTimes(1);
});

describe("touches propres à une boîte", () => {
  const press = (code: string, target: EventTarget = document.body, init: KeyboardEventInit = {}) =>
    act(() => void target.dispatchEvent(new KeyboardEvent("keydown", { code, key: code, bubbles: true, cancelable: true, ...init })));

  it("répondent sans rien choisir, mais laissent un bouton ou un champ répondre, et n'atteignent pas l'app", () => {
    const enter = vi.fn();
    const app = vi.fn();
    window.addEventListener("keydown", app);
    render(<Dialog label="Note vocale" keys={{ Enter: enter }} onClose={() => undefined}><button>Annuler</button><input /></Dialog>);
    press("Enter");
    press("NumpadEnter");
    press("Enter", document.body, { repeat: true });
    expect([enter.mock.calls.length, app.mock.calls.length]).toEqual([2, 0]);
    press("Enter", host.querySelector("button")!);
    press("Enter", host.querySelector("input")!);
    press("Enter", document.body, { metaKey: true });
    press("Space");
    expect([enter.mock.calls.length, app.mock.calls.length]).toEqual([2, 4]);
    window.removeEventListener("keydown", app);
  });

  it("rien si la boîte est verrouillée, ou sous une autre boîte, un menu ou une progression", () => {
    const enter = vi.fn();
    const Menu = () => (useEscape(() => undefined, "menu"), null);
    const box = (locked: boolean) => <Dialog key="1" label="1" locked={locked} keys={{ Enter: enter }} onClose={() => undefined}>1</Dialog>;
    for (const above of [<Dialog key="2" label="2" onClose={() => undefined}>2</Dialog>, <Menu key="2" />, <Progress key="2" />]) {
      render([box(false), above]);
      press("Enter");
    }
    render(box(true));
    press("Enter");
    expect(enter).not.toHaveBeenCalled();
    render(box(false));
    press("Enter");
    expect(enter).toHaveBeenCalledTimes(1);
  });
});

it("`top` place la boîte en haut", () => {
  render(<Dialog label="1" top="18vh" onClose={() => undefined}>1</Dialog>);
  const style = host.querySelector<HTMLElement>(".backdrop")!.style;
  expect([style.alignItems, style.paddingTop]).toEqual(["start", "18vh"]);
});

it("Segmented : une icône a le libellé pour nom", () => {
  const Icon = () => <svg />;
  render(<Segmented compact label="Affichage" value="grid" options={[["grid", "Mosaïque", Icon], ["text", "Texte"]]} onChange={() => undefined} />);
  const [icon, text] = Array.from(host.querySelectorAll("button"));
  expect(host.querySelector("[role=group]")!.className).toBe("segmented compact");
  expect([icon.textContent, icon.getAttribute("aria-label"), icon.title, icon.className]).toEqual(["", "Mosaïque", "Mosaïque", "selected icon-only"]);
  expect([text.textContent, text.hasAttribute("aria-label")]).toEqual(["Texte", false]);
});

it("erreur des réglages : croix facultative", () => {
  const close = vi.fn();
  render(<SettingsPage title="Réglages" done="Terminé" onClose={() => undefined} error="Échec" errorClose={{ label: "Fermer", onClose: close }}>{null}</SettingsPage>);
  act(() => host.querySelector<HTMLButtonElement>("button[aria-label=Fermer]")!.click());
  expect(close).toHaveBeenCalledTimes(1);
});

it("erreur des réglages : un toast s'ils sont fermés entre-temps", () => {
  let report: (message: string | null) => void = () => undefined;
  const Screen = () => {
    const [error, set] = useSettingsError();
    report = set;
    return <SettingsPage title="Réglages" done="Terminé" onClose={() => undefined} error={error}>{null}</SettingsPage>;
  };
  act(() => hideToast());
  render(<><Screen /><Toaster /></>);
  act(() => report("Échec"));
  expect([host.querySelector("[role=alert]")?.textContent, host.querySelector(".toast")]).toEqual(["Échec", null]);
  act(() => report(null));
  expect(host.querySelector("[role=alert]")).toBeNull();
  render(<><Toaster /></>);
  act(() => report(null));
  expect(host.querySelector(".toast")).toBeNull();
  act(() => report("Échec"));
  expect(host.querySelector(".toast")?.textContent).toBe("Échec");
});

describe("saisie en cours", () => {
  const Form = ({ text, onClose }: { text: string; onClose: () => void }) => (
    <Dialog label="Vente" dirty={useDirty([text])} onClose={onClose}><input id="amount" autoFocus /><button id="cancel" onClick={onClose}>Annuler</button></Dialog>
  );
  const confirm = () => host.querySelectorAll("[role=dialog]")[1];
  const click = (el: Element) => act(() => (el as HTMLElement).click());

  it("Échap demande avant d'abandonner, et rend le clavier au champ si on continue", async () => {
    const close = vi.fn();
    await settle(<Form text="" onClose={close} />);
    expect(hasDraft()).toBe(false);
    await settle(<Form text="12" onClose={close} />);
    expect(hasDraft()).toBe(true);
    escape();
    expect(confirm().querySelector("h3")!.textContent).toBe("Abandonner la saisie ?");
    // Échap dans la question : on continue la saisie
    escape();
    await act(async () => undefined);
    expect([confirm(), close.mock.calls.length, document.activeElement?.id]).toEqual([undefined, 0, "amount"]);
    escape();
    click(confirm().querySelector(".danger")!);
    expect(close).toHaveBeenCalledTimes(1);
    await settle(null);
    expect(hasDraft()).toBe(false);
  });

  it("`values` : la boîte compare elle-même à l'ouverture", async () => {
    const close = vi.fn();
    const box = (name: string) => <Dialog label="Tag" values={[name, null]} onClose={close}>{name}</Dialog>;
    await settle(box("a"));
    expect(hasDraft()).toBe(false);
    await settle(box("ab"));
    expect(hasDraft()).toBe(true);
    escape();
    expect([confirm() !== undefined, close.mock.calls.length]).toEqual([true, 0]);
    escape();
    await settle(box("a"));
    escape();
    expect(close).toHaveBeenCalledTimes(1);
    // Rouverte avec d'autres valeurs : nouveau point de départ
    await settle(null);
    await settle(box("z"));
    expect(hasDraft()).toBe(false);
  });

  it("ferme sans demander si rien n'a changé, ou si la valeur d'origine est revenue", async () => {
    const close = vi.fn();
    await settle(<Form text="1" onClose={close} />);
    await settle(<Form text="12" onClose={close} />);
    await settle(<Form text="1" onClose={close} />);
    escape();
    expect(close).toHaveBeenCalledTimes(1);
  });
});

it("SettingsForm : envoi sans recharger la page, champ nommé", () => {
  const send = vi.fn();
  render(<SettingsForm onSubmit={send} action={<button>Enregistrer</button>}><SettingsField label="Symbole"><input /></SettingsField></SettingsForm>);
  const event = new Event("submit", { bubbles: true, cancelable: true });
  act(() => void host.querySelector("form")!.dispatchEvent(event));
  expect([send.mock.calls.length, event.defaultPrevented]).toEqual([1, true]);
  expect(host.querySelector("input")!.labels![0].textContent).toBe("Symbole");
});

describe("clic droit", () => {
  let shown: string[] | null = null;
  let language = "fr";
  setupUi({
    language: () => language,
    menu: {
      Menu: { new: async ({ items }) => ({ popup: async () => void (shown = items) }) },
      PredefinedMenuItem: { new: async ({ item, text }) => text ?? item },
    },
  });
  const rightClick = async (selector: string) => {
    shown = null;
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 5, clientY: 5 });
    await act(async () => void host.querySelector(selector)!.dispatchEvent(event));
    await act(async () => new Promise((resolve) => setTimeout(resolve)));
    expect(event.defaultPrevented).toBe(true);
    return shown;
  };

  it("seulement les commandes de texte, selon l'endroit", async () => {
    render(<><p>Texte</p><input id="text" /><textarea /><input id="secret" type="password" /><input id="ro" readOnly /><input id="box" type="checkbox" /></>);
    const field = ["Couper", "Copier", "Coller", "Separator", "Tout sélectionner"];
    expect(await rightClick("p")).toBeNull();
    expect(await rightClick("#text")).toEqual(field);
    expect(await rightClick("textarea")).toEqual(field);
    expect(await rightClick("#secret")).toEqual(["Coller", "Separator", "Tout sélectionner"]);
    expect(await rightClick("#ro")).toEqual(["Copier", "Separator", "Tout sélectionner"]);
    expect(await rightClick("#box")).toBeNull();
    language = "en";
    expect(await rightClick("#text")).toEqual(["Cut", "Copy", "Paste", "Separator", "Select All"]);
    language = "fr";
  });

  it("« Copier » seulement sur le texte sélectionné", async () => {
    render(<p>Texte</p>);
    const rect = { left: 0, right: 10, top: 0, bottom: 10 };
    const range = { getClientRects: () => [rect] };
    const spy = vi.spyOn(window, "getSelection").mockReturnValue({ isCollapsed: false, rangeCount: 1, getRangeAt: () => range } as unknown as Selection);
    expect(await rightClick("p")).toEqual(["Copier"]);
    rect.left = 50;
    rect.right = 60;
    expect(await rightClick("p")).toBeNull();
    spy.mockRestore();
  });

  it("le menu de l'app passe avant", async () => {
    render(<div onContextMenu={(e) => e.preventDefault()}><input /></div>);
    expect(await rightClick("input")).toBeNull();
  });
});
