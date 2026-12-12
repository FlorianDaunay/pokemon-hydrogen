/**
 * Stockage IndexedDB. Regles :
 * - une ecriture est une transaction unique : elle est complete ou n'a pas eu lieu ;
 * - `previous` a toujours au moins PREVIOUS_AGE de recul, et une copie est gardee par jour ;
 * - a la fermeture de la page, une copie synchrone part dans localStorage (IndexedDB n'aurait pas le temps de finir) ;
 * - une sauvegarde illisible est mise de cote, jamais ecrasee.
 */
import type { Save } from '../game/types.ts';
import { parseSave } from './schema.ts';

const PREVIOUS_AGE = 5 * 60_000;
const DAILY_KEPT = 7;
const EXIT_KEY = 'hydrogen-exit';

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
  private constructor(db: IDBDatabase) { this.db = db; }

  static async open(name = 'pokemon-hydrogen'): Promise<Store> {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('saves'); r.result.createObjectStore('files'); };
    return new Store(await req(r));
  }

  async load(): Promise<LoadResult> {
    const errors: string[] = [];
    for (const { key, entry } of await this.entries()) {
      if (key.startsWith('broken-')) continue;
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
      localStorage.setItem(EXIT_KEY, JSON.stringify({ at: now, save: parseSave(save) }));
    } catch (e) { console.warn('Copie de sortie impossible', e); }
  }

  private async put(save: Save, now: number): Promise<void> {
    const tx = this.db.transaction('saves', 'readwrite'), st = tx.objectStore('saves');
    const finished = done(tx);
    const current = await req(st.get('current')) as Entry | undefined;
    const previous = await req(st.get('previous')) as Entry | undefined;
    if (current) {
      let valid = true;
      try { parseSave(current.save); } catch { valid = false; }
      if (!valid) st.put(current, `broken-${now}`);
      else if (!previous || now - previous.at >= PREVIOUS_AGE) st.put(current, 'previous');
    }
    const entry: Entry = { at: now, save };
    st.put(entry, 'current');
    st.put(entry, `day-${new Date(now).toISOString().slice(0, 10)}`);
    const days = (await req(st.getAllKeys()) as string[]).filter(k => k.startsWith('day-')).sort();
    for (const k of days.slice(0, -DAILY_KEPT)) st.delete(k);
    await finished;
  }

  /** Remplace la partie (import, nouvelle partie) en gardant l'ancienne a part. */
  async replace(save: Save, now = Date.now()): Promise<void> {
    await this.queue;
    const tx = this.db.transaction('saves', 'readwrite'), st = tx.objectStore('saves');
    const finished = done(tx);
    const current = await req(st.get('current')) as Entry | undefined;
    if (current) st.put(current, `replaced-${now}`);
    st.put({ at: now, save: structuredClone(save) }, 'current');
    await finished;
    try { localStorage.removeItem(EXIT_KEY); } catch { /* stockage bloque : il n'y a pas de copie de sortie */ }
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
    const all = keys.map((k, i) => ({ key: String(k), entry: values[i] as Entry }));
    const current = all.find(e => e.key === 'current');
    let exit: Entry | null = null;
    try { exit = JSON.parse(localStorage.getItem(EXIT_KEY) ?? 'null'); } catch { /* absente ou illisible */ }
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
