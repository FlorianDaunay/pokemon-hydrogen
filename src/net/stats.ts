/**
 * Envoi des resumes vers le depot prive de Florian (decision 104). Le jeton vient du pack, jamais du code.
 * Le joueur ne voit aucune erreur et n'attend jamais : au pire, rien ne part.
 */
import { parseSummary, type Summary } from '../game/summary.ts';

export const REPO = 'FlorianDaunay/pokemon-hydrogen-data', TOKEN_FILE = 'data/stats-token.txt', FOLDER = 'joueurs';
const SITE = 'floriandaunay.github.io', CHOICE = 'hydrogen.stats';
const MIN = 60_000, FIRST = 2 * MIN, EVERY = 10 * MIN, /** Sans rien de neuf que le temps de jeu. */ IDLE = 60 * MIN;

type Fetch = typeof fetch;
const api = (path: string) => `https://api.github.com/repos/${REPO}/contents/${path}`;
const call = (f: Fetch, token: string, path: string, init: RequestInit = {}) => f(api(path), {
  ...init, cache: 'no-store', signal: AbortSignal.timeout(20_000),
  headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' },
});

/** Reponse du joueur au message, gardee dans ce navigateur. `null` : pas encore demande. */
export function consent(): boolean | null { try { const v = localStorage.getItem(CHOICE); return v === 'oui' ? true : v === 'non' ? false : null; } catch { return false; } }
export function setConsent(ok: boolean): void { try { localStorage.setItem(CHOICE, ok ? 'oui' : 'non'); } catch { /* stockage refuse : rien ne part */ } }

/** Jeton du pack, seulement sur le site publie : ni en developpement, ni pendant les tests. */
export function tokenFor(pack: { has(p: string): boolean; bytes(p: string): Uint8Array }, host = location.hostname): string | null {
  if (host !== SITE || !pack.has(TOKEN_FILE)) return null;
  return new TextDecoder().decode(pack.bytes(TOKEN_FILE)).trim() || null;
}

/** Un fichier par joueur. L'identifiant peut venir d'une sauvegarde importee : rien d'autre que des lettres et chiffres. */
export const fileOf = (id: string): string => `${FOLDER}/${id.replace(/[^A-Za-z0-9-]/g, '_').slice(0, 100)}.json`;
const base64 = (text: string) => btoa(Array.from(new TextEncoder().encode(text), b => String.fromCharCode(b)).join(''));

/** Depose un resume. `refuse` : le jeton ne vaut plus rien, inutile d'insister. `plus-tard` : reseau, ou trop d'ecritures en meme temps. */
export async function push(token: string, s: Summary, f: Fetch = fetch, wait = (ms: number) => new Promise<unknown>(ok => setTimeout(ok, ms))): Promise<'ok' | 'refuse' | 'plus-tard'> {
  try {
    for (let n = 0; n < 3; n++) {
      if (n) await wait(1000 * 2 ** n * (0.5 + Math.random()));
      const old = await call(f, token, fileOf(s.id));
      if (old.status === 401 || old.status === 403) return 'refuse';
      // 404 : premier envoi de ce joueur.
      if (!old.ok && old.status !== 404) continue;
      const sha = old.ok ? (await old.json() as { sha: string }).sha : undefined;
      const put = await call(f, token, fileOf(s.id), { method: 'PUT', body: JSON.stringify({ message: 'Résumé', content: base64(JSON.stringify(s, null, 1)), sha }) });
      if (put.ok) return 'ok';
      if ([401, 403, 404].includes(put.status)) return 'refuse';
      // 409 ou 422 : quelqu'un a ecrit entre la lecture et l'envoi.
    }
  } catch { /* hors ligne */ }
  return 'plus-tard';
}

/** Ce qui compte comme du neuf : tout sauf l'heure et le temps de jeu. */
const news = (s: Summary) => JSON.stringify({ ...s, at: 0, playSeconds: 0 });

/** Envoie le resume de temps en temps. Renvoie de quoi arreter. */
export function report(token: string, take: () => Summary, send = push): () => void {
  let timer: ReturnType<typeof setTimeout>, last = '', at = 0, off = false;
  const turn = async () => {
    if (consent()) {
      const s = take();
      if (news(s) !== last || s.at - at >= IDLE) {
        const r = await send(token, s);
        if (r === 'refuse') return;
        if (r === 'ok') { last = news(s); at = s.at; }
      }
    }
    if (!off) timer = setTimeout(turn, EVERY);
  };
  timer = setTimeout(turn, FIRST);
  return () => { off = true; clearTimeout(timer); };
}

/** Efface le resume d'un joueur qui ne veut plus participer. */
export async function forget(token: string, id: string, f: Fetch = fetch): Promise<void> {
  try {
    const old = await call(f, token, fileOf(id));
    if (old.ok) await call(f, token, fileOf(id), { method: 'DELETE', body: JSON.stringify({ message: 'Retrait', sha: (await old.json() as { sha: string }).sha }) });
  } catch { /* hors ligne */ }
}

/** Lit tous les resumes. Un fichier abime est compte, pas montre. `known` evite de relire ce qui n'a pas change. */
export async function readAll(token: string, f: Fetch = fetch, known = new Map<string, Summary>()): Promise<{ list: Summary[]; broken: number }> {
  const r = await call(f, token, FOLDER);
  if (r.status === 404) {
    // Dossier absent (personne n'a encore envoye), ou jeton qui ne voit pas le depot.
    if ((await call(f, token, '')).ok) return { list: [], broken: 0 };
    throw new Error('Ce jeton ne voit pas le dépôt des statistiques.');
  }
  if (r.status === 401) throw new Error('Jeton refusé : il est faux, expiré ou révoqué.');
  if (!r.ok) throw new Error(`GitHub a répondu ${r.status}.`);
  const files = (await r.json() as { name: string; type: string; sha: string }[]).filter(x => x.type === 'file' && x.name.endsWith('.json')), list: Summary[] = [];
  let broken = 0;
  for (let i = 0; i < files.length; i += 8) await Promise.all(files.slice(i, i + 8).map(async x => {
    const had = known.get(x.sha);
    if (had) return void list.push(had);
    const one = await call(f, token, `${FOLDER}/${encodeURIComponent(x.name)}`);
    if (!one.ok) throw new Error(`GitHub a répondu ${one.status}.`);
    try {
      const { content } = await one.json() as { content: string }, bytes = Uint8Array.from(atob(content.replace(/\s/g, '')), c => c.charCodeAt(0));
      const s = parseSummary(JSON.parse(new TextDecoder().decode(bytes)));
      known.set(x.sha, s); list.push(s);
    } catch { broken++; }
  }));
  return { list, broken };
}

/** Les autres joueurs, pour le classement. Garde la derniere liste lue si GitHub ne repond plus. */
export class Board {
  list: Summary[] = [];
  error = false;
  private at = 0;
  private busy = false;
  private known = new Map<string, Summary>();
  private listeners = new Set<() => void>();
  private token: string;
  constructor(token: string) { this.token = token; }
  subscribe(f: () => void): () => void { this.listeners.add(f); return () => { this.listeners.delete(f); }; }
  start(): () => void { void this.refresh(); const timer = setInterval(() => void this.refresh(), EVERY); return () => clearInterval(timer); }
  /** `age` : ne relit pas une liste plus fraiche que cela. */
  async refresh(age = 0): Promise<void> {
    if (this.busy || Date.now() - this.at < age) return;
    this.busy = true;
    try { this.list = (await readAll(this.token, (...a) => fetch(...a), this.known)).list; this.at = Date.now(); this.error = false; } catch { this.error = true; }
    this.busy = false;
    for (const f of this.listeners) f();
  }
}
