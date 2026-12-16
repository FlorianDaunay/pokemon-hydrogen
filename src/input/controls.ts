/**
 * Commandes : touches du clavier changeables, manette (API Gamepad, disposition standard).
 *
 * Le reste du jeu ne connait que les touches d'origine (fleches, Entree, Echap, Maj, B). Une touche
 * changee est donc traduite ici, avant tout le monde, en la touche d'origine de son action ; la
 * manette rejoue ses boutons de la meme facon. Dans les menus, la croix deplace la selection et
 * A valide. Les reglages restent dans ce navigateur, hors de la sauvegarde.
 */

export type Action = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'run' | 'bike';
export interface Bindings { keys: Record<Action, string[]>; pad: Record<Action, number[]> }
export type Input = { key: string } | { pad: number };

export const ACTIONS: { id: Action; label: string }[] = [
  { id: 'up', label: 'Haut' }, { id: 'down', label: 'Bas' }, { id: 'left', label: 'Gauche' }, { id: 'right', label: 'Droite' },
  { id: 'ok', label: 'Parler, ramasser, valider' }, { id: 'back', label: 'Menu, retour' }, { id: 'run', label: 'Courir (maintenir)' }, { id: 'bike', label: 'Vélo' },
];
const IDS = ACTIONS.map(a => a.id);

export const DEFAULTS: Bindings = {
  keys: { up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], ok: ['Enter', 'Space', 'KeyE'], back: ['Escape'], run: ['ShiftLeft', 'ShiftRight'], bike: ['KeyB'] },
  pad: { up: [12], down: [13], left: [14], right: [15], ok: [0], back: [1, 9], run: [2], bike: [3] },
};
/** Au plus tant d'entrees par action. */
export const MAX_KEYS = 4, MAX_PAD = 3;

/** La touche que le reste du jeu comprend pour chaque action. */
const CANON: Record<Action, { code: string; key: string }> = {
  up: { code: 'ArrowUp', key: 'ArrowUp' }, down: { code: 'ArrowDown', key: 'ArrowDown' }, left: { code: 'ArrowLeft', key: 'ArrowLeft' }, right: { code: 'ArrowRight', key: 'ArrowRight' },
  ok: { code: 'Enter', key: 'Enter' }, back: { code: 'Escape', key: 'Escape' }, run: { code: 'ShiftLeft', key: 'Shift' }, bike: { code: 'KeyB', key: 'b' },
};
const DIRS: Action[] = ['up', 'down', 'left', 'right'];

const STORE = 'hydrogen.commandes';

export function resolve(b: Bindings, code: string): Action | undefined { return IDS.find(a => b.keys[a].includes(code)); }
export function resolvePad(b: Bindings, button: number): Action[] { return IDS.filter(a => b.pad[a].includes(button)); }

/** Que faire d'une touche du clavier : la laisser passer, l'avaler, ou la rejouer comme une autre action. */
export function translate(b: Bindings, code: string): 'pass' | 'drop' | Action {
  const mine = resolve(b, code), base = resolve(DEFAULTS, code);
  return mine === base ? 'pass' : mine ?? 'drop';
}

/** Attribue une touche ou un bouton a une action, en le retirant des autres. */
export function assign(b: Bindings, action: Action, input: Input): Bindings {
  const out = clone(b);
  if ('key' in input) {
    for (const a of IDS) out.keys[a] = out.keys[a].filter(c => c !== input.key);
    out.keys[action] = [...out.keys[action], input.key].slice(-MAX_KEYS);
  } else {
    for (const a of IDS) out.pad[a] = out.pad[a].filter(c => c !== input.pad);
    out.pad[action] = [...out.pad[action], input.pad].slice(-MAX_PAD);
  }
  return out;
}

export function unassign(b: Bindings, action: Action, input: Input): Bindings {
  const out = clone(b);
  if ('key' in input) out.keys[action] = out.keys[action].filter(c => c !== input.key);
  else out.pad[action] = out.pad[action].filter(c => c !== input.pad);
  return out;
}

const clone = (b: Bindings): Bindings => ({ keys: { ...b.keys }, pad: { ...b.pad } });

/** Relit des reglages enregistres ; tout ce qui manque ou est abime reprend la valeur d'origine. */
export function parse(raw: string | null): Bindings {
  const out = clone(DEFAULTS);
  try {
    const v = JSON.parse(raw ?? 'null') as { keys?: Record<string, unknown>; pad?: Record<string, unknown> } | null;
    for (const a of IDS) {
      const k = v?.keys?.[a], p = v?.pad?.[a];
      if (Array.isArray(k) && k.every(c => typeof c === 'string')) out.keys[a] = (k as string[]).slice(0, MAX_KEYS);
      if (Array.isArray(p) && p.every(c => Number.isInteger(c) && c >= 0 && c < 32)) out.pad[a] = (p as number[]).slice(0, MAX_PAD);
    }
  } catch { /* illisible : reglages d'origine */ }
  return out;
}

// --- Etat ---

let bindings: Bindings = DEFAULTS;
const held = new Set<Action>();
const listeners = new Set<() => void>();
let capturing: ((i: Input) => void) | null = null;
/** Manettes branchees, par indice. */
export const pads = new Map<number, string>();

export function current(): Bindings { return bindings; }
export function isHeld(a: Action): boolean { return held.has(a); }
export function subscribe(f: () => void): () => void { listeners.add(f); return () => listeners.delete(f); }
const changed = () => { for (const f of listeners) f(); };

export function save(b: Bindings): void {
  bindings = b;
  try { localStorage.setItem(STORE, JSON.stringify(b)); } catch { /* stockage bloque : le reglage vaut pour la session */ }
  changed();
}

/** La prochaine touche ou le prochain bouton presse est donne a `f` au lieu d'agir. */
export function capture(f: ((i: Input) => void) | null): void { capturing = f; changed(); }
export function isCapturing(): boolean { return !!capturing; }

// --- Marques de manettes ---

export type Brand = 'xbox' | 'playstation' | 'nintendo';
export function brandOf(id: string): Brand {
  const s = id.toLowerCase();
  if (/xbox|045e/.test(s)) return 'xbox';
  if (/054c|playstation|dualsense|dualshock/.test(s) || s.startsWith('wireless controller')) return 'playstation';
  if (/057e|nintendo|pro controller|joy-con/.test(s)) return 'nintendo';
  return 'xbox';
}
/** Noms des boutons selon la marque ; les quatre boutons de face sont reperes par leur place (0 en bas). */
export function buttonName(n: number, brand: Brand = 'xbox'): string {
  const face = { xbox: ['A', 'B', 'X', 'Y'], playstation: ['Croix', 'Rond', 'Carré', 'Triangle'], nintendo: ['B', 'A', 'Y', 'X'] }[brand];
  const shoulders = { xbox: ['LB', 'RB', 'LT', 'RT', 'View', 'Menu'], playstation: ['L1', 'R1', 'L2', 'R2', 'Share', 'Options'], nintendo: ['L', 'R', 'ZL', 'ZR', '−', '+'] }[brand];
  if (n < 4) return face[n];
  if (n < 10) return shoulders[n - 4];
  return ({ 10: 'Stick gauche', 11: 'Stick droit', 12: 'Croix ↑', 13: 'Croix ↓', 14: 'Croix ←', 15: 'Croix →', 16: 'Accueil' } as Record<number, string>)[n] ?? `Bouton ${n}`;
}
export function brand(): Brand { const first = [...pads.values()][0]; return first ? brandOf(first) : 'xbox'; }
export function brandLabel(b: Brand): string { return { xbox: 'Xbox', playstation: 'PlayStation', nintendo: 'Switch' }[b]; }

// --- Noms des touches ---

let layout: Map<string, string> | null = null;
const NAMES: Record<string, string> = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Enter: 'Entrée', Space: 'Espace', Escape: 'Échap', ShiftLeft: 'Maj gauche', ShiftRight: 'Maj droite',
  ControlLeft: 'Ctrl gauche', ControlRight: 'Ctrl droite', AltLeft: 'Alt', AltRight: 'Alt Gr', Tab: 'Tab', Backspace: 'Retour arrière', CapsLock: 'Verr. maj',
};
/** Nom de la touche sur le clavier du joueur (ZQSD sur un AZERTY) quand le navigateur sait le dire. */
export function keyName(code: string): string {
  if (NAMES[code]) return NAMES[code];
  const l = layout?.get(code);
  if (l) return l.toUpperCase();
  return code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Pavé ');
}

// --- Branchement ---

const FOCUSABLE = 'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])';
const visible = (e: Element) => e.getClientRects().length > 0;
const typing = (t: EventTarget | null) => t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || (t instanceof HTMLInputElement && !['range', 'checkbox', 'radio', 'button'].includes(t.type)) || (t instanceof HTMLElement && t.isContentEditable);

function fire(type: 'keydown' | 'keyup', a: Action, repeat = false, target: EventTarget | null = document.activeElement): void {
  const { code, key } = CANON[a];
  (target && target !== document.body ? target : document.body).dispatchEvent(new KeyboardEvent(type, { code, key, repeat, bubbles: true, cancelable: true, shiftKey: a === 'run' ? type === 'keydown' : held.has('run') }));
}

/** Ou la croix de la manette deplace la selection plutot que le joueur. */
function scope(): Element | null {
  if (document.querySelector('.choice')) return null; // gere ses fleches lui-meme
  const w = [...document.querySelectorAll('aside.window, .modal.map')].filter(visible).at(-1);
  if (w) return w;
  if (document.querySelector('.battle')) return null; // idem
  if (!document.querySelector('.play')) return document.querySelector('main.title') ?? document.body;
  return null;
}

/** Deplace la selection vers le bouton le plus proche dans cette direction. */
export function nudge(root: Element, dir: Action): void {
  const all = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible), from = document.activeElement as HTMLElement | null;
  if (!from || !root.contains(from) || from === root) { all[0]?.focus(); return; }
  if (from instanceof HTMLInputElement && from.type === 'range' && (dir === 'left' || dir === 'right')) {
    if (dir === 'left') from.stepDown(); else from.stepUp();
    from.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir as 'up'];
  const a = from.getBoundingClientRect();
  let best: HTMLElement | null = null, score = Infinity;
  for (const b of all) {
    if (b === from) continue;
    const r = b.getBoundingClientRect(), dx = r.x + r.width / 2 - a.x - a.width / 2, dy = r.y + r.height / 2 - a.y - a.height / 2, ahead = dx * d[0] + dy * d[1], side = Math.abs(dx * d[1]) + Math.abs(dy * d[0]);
    if (ahead > 4 && ahead + side * 2 < score) { score = ahead + side * 2; best = b; }
  }
  best?.focus();
}

function press(a: Action, repeat = false): void {
  if (!repeat) held.add(a);
  document.documentElement.classList.add('pad-nav');
  if (DIRS.includes(a)) {
    const s = scope();
    if (s) return nudge(s, a);
    return fire('keydown', a, repeat);
  }
  if (repeat) return;
  if (a === 'ok') {
    const s = scope(), el = document.activeElement;
    if (s && !(el instanceof HTMLElement && el !== document.body && s.contains(el))) return void s.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    if (el instanceof HTMLElement && el !== document.body && el.matches('button, a[href], input[type=checkbox], input[type=radio], summary')) return el.click();
    return fire('keydown', a);
  }
  if (a === 'back' && !document.querySelector('.play')) {
    const back = [...document.querySelectorAll<HTMLButtonElement>('main.title button')].filter(visible).find(b => /Retour|Annuler/.test(b.textContent ?? ''));
    if (back) return back.click();
  }
  if (a !== 'run') fire('keydown', a);
}

function release(a: Action): void {
  held.delete(a);
  if (DIRS.includes(a) || a === 'run') fire('keyup', a);
}

let installed = false;

/** A appeler une fois, avant tout autre ecouteur du clavier. */
export function install(): void {
  if (installed) return;
  installed = true;
  try { bindings = parse(localStorage.getItem(STORE)); } catch { bindings = DEFAULTS; }
  void (navigator as Navigator & { keyboard?: { getLayoutMap(): Promise<Map<string, string>> } }).keyboard?.getLayoutMap().then(m => { layout = m; changed(); }).catch(() => undefined);

  const key = (e: KeyboardEvent) => {
    if (!e.isTrusted) return; // nos propres touches rejouees
    if (capturing && e.type === 'keydown') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (!e.repeat) { const f = capturing; capturing = null; f({ key: e.code }); changed(); }
      return;
    }
    if (typing(e.target)) return;
    const mine = resolve(bindings, e.code);
    if (mine) { if (e.type === 'keydown') held.add(mine); else held.delete(mine); }
    if (e.type === 'keydown') document.documentElement.classList.remove('pad-nav');
    const t = translate(bindings, e.code);
    if (t === 'pass') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (t !== 'drop') fire(e.type as 'keydown', t, e.repeat, e.target);
  };
  addEventListener('keydown', key, true);
  addEventListener('keyup', key, true);
  addEventListener('blur', () => held.clear());
  addEventListener('pointerdown', () => document.documentElement.classList.remove('pad-nav'));

  addEventListener('gamepadconnected', e => { pads.set(e.gamepad.index, e.gamepad.id); changed(); loop(); });
  addEventListener('gamepaddisconnected', e => { pads.delete(e.gamepad.index); for (const a of [...padHeld]) { padHeld.delete(a); release(a); } changed(); });
}

// --- Manette ---

const padHeld = new Set<Action>();
let lastButtons = new Set<number>(), since = new Map<Action, number>(), running = false;
/** Delai avant que la croix se repete, puis intervalle, en millisecondes. */
const REPEAT = 380, EVERY = 140;

function loop(): void {
  if (running) return;
  running = true;
  const tick = (now: number) => {
    if (!pads.size) { running = false; return; }
    const buttons = new Set<number>(), want = new Set<Action>();
    for (const p of navigator.getGamepads()) {
      if (!p?.connected) continue;
      p.buttons.forEach((b, i) => { if (b.pressed || b.value > 0.5) buttons.add(i); });
      const [x = 0, y = 0] = p.axes;
      if (Math.max(Math.abs(x), Math.abs(y)) > 0.5) want.add(Math.abs(x) > Math.abs(y) ? x > 0 ? 'right' : 'left' : y > 0 ? 'down' : 'up');
    }
    if (capturing) {
      const fresh = [...buttons].find(b => !lastButtons.has(b));
      if (fresh !== undefined) { const f = capturing; capturing = null; f({ pad: fresh }); changed(); }
    } else if (!document.hidden) {
      for (const b of buttons) for (const a of resolvePad(bindings, b)) want.add(a);
      for (const a of padHeld) if (!want.has(a)) { padHeld.delete(a); since.delete(a); release(a); }
      for (const a of want) {
        if (!padHeld.has(a)) { padHeld.add(a); since.set(a, now + REPEAT); press(a); }
        else if (DIRS.includes(a) && now >= since.get(a)!) { since.set(a, now + EVERY); press(a, true); }
      }
    }
    lastButtons = buttons;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
