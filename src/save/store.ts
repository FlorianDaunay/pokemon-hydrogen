/**
 * Stockage IndexedDB. Regles :
 * - une ecriture est une transaction unique : elle est complete ou n'a pas eu lieu ;
 * - `previous` a toujours au moins PREVIOUS_AGE de recul, et une copie est gardee par jour ;
 * - a la fermeture de la page, une copie synchrone part dans localStorage (IndexedDB n'aurait pas le temps de finir) ;
 * - une sauvegarde illisible est mise de cote, jamais ecrasee ;
 * - trois emplacements independants : le premier garde les cles d'origine, les autres les prefixent (`s2:`, `s3:`) ;
 * - un emplacement efface garde ses copies : seul le marqueur `empty` dit qu'il n'y a plus de partie en cours.
 */
import type { Save } from '../game/types.ts';
import { parseSave } from './schema.ts';

const PREVIOUS_AGE = 5 * 60_000;
const DAILY_KEPT = 7;
export const SLOTS = [1, 2, 3];

interface Entry { at: number; save: unknown }
export interface LoadResult { save: Save | null; from: string | null; errors: string[] }
export interface Backup { key: string; at: number; save: Save }

const done = (tx: IDBTransaction) => new Promise<void>((ok, ko) => {
  tx.oncomplete = () => ok();
  tx.onerror = tx.onabort = () => ko(tx.error ?? new Error('Écriture interrompue'));
});
const req = <T>(r: IDBRequest<T>) => new Promise<T>((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });

export class Store {
  private queue: Promise<unknown> = Promise.resolve();
  private db: IDBDatabase;
  /** Emplacement en cours : tout ce qui suit ne touche que lui. */
  slot = 1;
  private constructor(db: IDBDatabase) { this.db = db; }

  static async open(name = 'pokemon-hydrogen'): Promise<Store> {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('saves'); r.result.createObjectStore('files'); };
    return new Store(await req(r));
  }

  private get prefix(): string { return this.slot === 1 ? '' : `s${this.slot}:`; }
  private get exitKey(): string { return this.slot === 1 ? 'hydrogen-exit' : `hydrogen-exit-${this.slot}`; }

  async load(): Promise<LoadResult> {
    const errors: string[] = [], all = await this.entries(), gone = all.find(e => e.key === 'empty');
    // Efface par le joueur : ses copies restent, sans etre reprises toutes seules.
    if (gone && !all.some(e => ['exit', 'current'].includes(e.key) && e.entry.at > gone.entry.at)) return { save: null, from: null, errors };
    for (const { key, entry } of all) {
      if (key.startsWith('broken-') || key === 'empty') continue;
      try { return { save: parseSave(entry.save), from: key, errors }; }
      catch (e) { errors.push(`${key} : ${(e as Error).message}`); }
    }
    return { save: null, from: null, errors };
  }

  /** Ecritures en file : deux sauvegardes ne se croisent jamais. */
  write(save: Save, now = Date.now()): Promise<void> {
    save.updatedAt = now;
    let copy: Save;
    // Une partie invalide ne remplace jamais la derniere bonne.
    try { copy = parseSave(save); } catch (e) { return Promise.reject(e); }
    const run = this.queue.then(() => this.put(copy, now));
    this.queue = run.catch(() => undefined);
    return run;
  }

  /** A appeler quand la page se ferme : aboutit avant que le navigateur ne la coupe. */
  writeOnExit(save: Save, now = Date.now()): void {
    try {
      save.updatedAt = now;
      localStorage.setItem(this.exitKey, JSON.stringify({ at: now, save: parseSave(save) }));
    } catch (e) { console.warn('Copie de sortie impossible', e); }
  }

  private async put(save: Save, now: number): Promise<void> {
    const p = this.prefix, tx = this.db.transaction('saves', 'readwrite'), st = tx.objectStore('saves');
    const finished = done(tx);
    const current = await req(st.get(`${p}current`)) as Entry | undefined;
    const previous = await req(st.get(`${p}previous`)) as Entry | undefined;
    if (current) {
      let valid = true;
      try { parseSave(current.save); } catch { valid = false; }
      if (!valid) st.put(current, `${p}broken-${now}`);
      else if (!previous || now - previous.at >= PREVIOUS_AGE) st.put(current, `${p}previous`);
    }
    const entry: Entry = { at: now, save };
    st.put(entry, `${p}current`);
    st.delete(`${p}empty`);
    st.put(entry, `${p}day-${new Date(now).toISOString().slice(0, 10)}`);
    const days = (await req(st.getAllKeys()) as string[]).filter(k => k.startsWith(`${p}day-`)).sort();
    for (const k of days.slice(0, -DAILY_KEPT)) st.delete(k);
    await finished;
  }

  /** Remplace la partie (import, nouvelle partie) en gardant l'ancienne a part. */
  async replace(save: Save, now = Date.now()): Promise<void> {
    await this.swap(now, save);
  }

  /** Libere l'emplacement. La partie reste dans ses copies de secours. */
  async erase(now = Date.now()): Promise<void> { await this.swap(now, null); }

  private async swap(now: number, save: Save | null): Promise<void> {
    await this.queue;
    const p = this.prefix, exit = this.exit(), tx = this.db.transaction('saves', 'readwrite'), st = tx.objectStore('saves');
    const finished = done(tx);
    const current = await req(st.get(`${p}current`)) as Entry | undefined;
    if (current) st.put(current, `${p}replaced-${now}`);
    // La copie de sortie peut etre plus recente : elle va disparaitre, on la garde aussi.
    if (exit && exit.at > (current?.at ?? 0)) st.put(exit, `${p}replaced-${now}-sortie`);
    if (save) { st.put({ at: now, save: structuredClone(save) }, `${p}current`); st.delete(`${p}empty`); }
    else { st.delete(`${p}current`); st.put({ at: now, save: null }, `${p}empty`); }
    await finished;
    try { localStorage.removeItem(this.exitKey); } catch { /* stockage bloque : il n'y a pas de copie de sortie */ }
  }

  private exit(): Entry | null {
    try { return JSON.parse(localStorage.getItem(this.exitKey) ?? 'null') as Entry | null; } catch { return null; /* absente ou illisible */ }
  }

  async backups(): Promise<Backup[]> {
    const out: Backup[] = [];
    for (const { key, entry } of await this.entries()) {
      try { out.push({ key, at: entry.at, save: parseSave(entry.save) }); } catch { /* illisible : conservee mais non proposee */ }
    }
    return out;
  }

  /** La copie de sortie si elle est plus recente, puis `current`, puis les copies de la plus recente a la plus ancienne. */
  private async entries(): Promise<{ key: string; entry: Entry }[]> {
    const st = this.db.transaction('saves').objectStore('saves');
    const [keys, values] = await Promise.all([req(st.getAllKeys()), req(st.getAll())]);
    const p = this.prefix, all = keys.map((k, i) => ({ key: String(k), entry: values[i] as Entry })).filter(e => p ? e.key.startsWith(p) : !/^s\d:/.test(e.key)).map(e => ({ ...e, key: e.key.slice(p.length) }));
    const current = all.find(e => e.key === 'current');
    const exit = this.exit();
    if (exit && exit.at >= (current?.entry.at ?? 0)) all.push({ key: 'exit', entry: exit });
    const rank = (k: string) => k === 'exit' ? -1 : k === 'current' ? 0 : k === 'previous' || k.startsWith('day-') ? 1 : 2;
    return all.sort((a, b) => rank(a.key) - rank(b.key) || b.entry.at - a.entry.at);
  }

  async getFile(name: string): Promise<ArrayBuffer | undefined> {
    return req(this.db.transaction('files').objectStore('files').get(name));
  }

  async putFile(name: string, data: ArrayBuffer): Promise<void> {
    const tx = this.db.transaction('files', 'readwrite');
    tx.objectStore('files').put(data, name);
    await done(tx);
  }
}
