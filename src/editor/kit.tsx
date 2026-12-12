/** Outils communs aux onglets de l'editeur : fichiers, annulation, champs de recherche. */
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import type { Encounters } from '../game/wild.ts';
import { dex } from '../game/mons.ts';
import { abilityName, itemName, moveName, speciesName } from '../ui/names.ts';

const HEAD = { 'x-editeur': '1' };
export async function load<T>(file: string): Promise<T> {
  const r = await fetch(`/__content/${file}`, { headers: HEAD });
  if (!r.ok) throw new Error(`Lecture impossible de ${file} : ${await r.text()}`);
  return r.json() as Promise<T>;
}
export async function store(file: string, doc: unknown): Promise<void> {
  const r = await fetch(`/__content/${file}`, { method: 'PUT', headers: HEAD, body: write(file, doc) });
  if (!r.ok) throw new Error(`Enregistrement impossible : ${await r.text()}`);
}

/** Une espece par ligne dans les tables de rencontres, comme a la main. */
export function write(file: string, doc: unknown): string {
  if (file !== 'encounters.json') return JSON.stringify(doc, null, 1) + '\n';
  const { biomes, places } = doc as Encounters;
  const group = (g: Encounters['biomes']) => Object.keys(g).length
    ? `{\n${Object.entries(g).map(([k, t]) => `  ${JSON.stringify(k)}: { "levels": ${JSON.stringify(t.levels)}, "mons": [\n${t.mons.map(m => `   ${JSON.stringify(m)}`).join(',\n')}\n  ] }`).join(',\n')}\n }` : '{}';
  return `{\n "biomes": ${group(biomes)},\n "places": ${group(places)}\n}\n`;
}

/** Fichiers modifies et pas encore enregistres : previent avant de quitter. */
export const unsaved = new Set<string>();
addEventListener('beforeunload', e => { if (unsaved.size) e.preventDefault(); });

export interface Doc<T> { value: T; edit(f: (draft: T) => void): void; /** Remplace tout, comme une modification. */ replace(v: T): void; undo(): void; redo(): void; canUndo: boolean; canRedo: boolean; dirty: boolean; save(): Promise<void>; status: string }

export const savedAt = () => `Enregistré à ${new Date().toLocaleTimeString('fr-FR')}`;

interface Source<T> { load(file: string): Promise<T>; store(file: string, v: T): Promise<void>; done(): string }
const CONTENT: Source<never> = { load, store, done: savedAt };

/** Un fichier JSON en memoire, avec annulation. */
export function useDoc<T>(file: string, source: Source<T> = CONTENT as unknown as Source<T>): Doc<T> | string {
  const h = useRef<{ list: T[]; at: number; saved: T } | null>(null), [, refresh] = useReducer((n: number, _: void) => n + 1, 0), [status, setStatus] = useState('Chargement...');
  useEffect(() => { source.load(file).then(v => { h.current = { list: [v], at: 0, saved: v }; setStatus(''); }, e => setStatus(String(e.message))); }, [file]);
  const s = h.current;
  if (!s) return status;
  const mark = () => { if (s.list[s.at] === s.saved) unsaved.delete(file); else unsaved.add(file); refresh(); };
  const move = (by: number) => { if (s.list[s.at + by] !== undefined) { s.at += by; mark(); } };
  const push = (d: T) => {
    s.list = [...s.list.slice(Math.max(0, s.at - 100), s.at + 1), d];
    s.at = s.list.length - 1;
    setStatus('');
    mark();
  };
  return {
    value: s.list[s.at], status, canUndo: s.at > 0, canRedo: s.at < s.list.length - 1, dirty: s.list[s.at] !== s.saved,
    async save() {
      const v = s.list[s.at];
      try { await source.store(file, v); s.saved = v; setStatus(source.done()); } catch (e) { setStatus((e as Error).message); }
      mark();
    },
    edit(f) {
      const d = structuredClone(s.list[s.at]);
      f(d);
      push(d);
    },
    replace: push,
    undo() { move(-1); },
    redo() { move(1); },
  };
}

export const typing = (e: Event) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement;

/** `action` : nom du bouton principal, alors toujours actif sauf si `blocked`. */
export function Bar({ doc, children, action, blocked }: { doc: Omit<Doc<unknown>, 'value' | 'edit' | 'replace'>; children?: ComponentChildren; action?: string; blocked?: boolean }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      const k = e.key.toLowerCase();
      // Un champ en cours de saisie prend sa valeur avant l'enregistrement.
      if (k === 's') { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); setTimeout(() => { if (!block.current) void latest.current.save(); }); }
      else if (!typing(e) && k === 'z' && !e.shiftKey) { e.preventDefault(); latest.current.undo(); }
      else if (!typing(e) && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); latest.current.redo(); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  const latest = useRef(doc);
  latest.current = doc;
  const block = useRef(false);
  block.current = !!blocked;
  return <div class="bar">{children}<span class="state" role="status">{doc.status || (doc.dirty && !action ? 'Modifications non enregistrées' : '')}</span>
    <button disabled={!doc.canUndo} onClick={() => doc.undo()}>Annuler</button><button disabled={!doc.canRedo} onClick={() => doc.redo()}>Rétablir</button>
    <button class="primary" disabled={action ? blocked : !doc.dirty} onClick={() => void doc.save()}>{action ?? 'Enregistrer'}</button></div>;
}

export type Option = [id: string, label: string];
export const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Champ de recherche par nom. Rouge tant que le nom n'existe pas. `empty` : valeur vide permise, et texte affiche alors. */
export function Find({ value, options, onPick, label, empty, wrong }: { value: string; options: Option[]; onPick: (id: string) => void; label: string; empty?: string; wrong?: string }) {
  const id = useMemo(() => `l${Math.random().toString(36).slice(2)}`, []), shown = value ? options.find(o => o[0] === value)?.[1] ?? value : '';
  const [text, setText] = useState(shown), [open, setOpen] = useState(false);
  useEffect(() => setText(shown), [shown]);
  const match = (t: string) => options.find(o => plain(o[1]) === plain(t)), ok = !!match(text) || text === shown || (empty !== undefined && !text.trim());
  const take = (t: string) => {
    setText(t);
    const m = match(t);
    if (m) { if (m[0] !== value) onPick(m[0]); } else if (empty !== undefined && !t.trim() && value) onPick('');
  };
  return <><input class="find" aria-label={label} placeholder={empty ?? label} list={open ? id : undefined} value={text} data-bad={!ok} data-odd={!!wrong} title={ok ? wrong ?? '' : 'Nom inconnu'}
    onFocus={e => { setOpen(true); e.currentTarget.select(); }} onBlur={() => { setOpen(false); if (!ok) setText(shown); }} onInput={e => take(e.currentTarget.value)} />
    {open && <datalist id={id}>{options.map(([k, l]) => <option key={k} value={l} />)}</datalist>}</>;
}

export function Num({ value, min = 0, max = 999, step = 1, label, onSet }: { value: number; min?: number; max?: number; step?: number; label: string; onSet: (n: number) => void }) {
  return <input type="number" aria-label={label} value={value} min={min} max={max} step={step} onChange={e => {
    const n = Number(e.currentTarget.value), v = e.currentTarget.value !== '' && Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : value;
    e.currentTarget.value = String(v);
    if (v !== value) onSet(v);
  }} />;
}

/** Texte valide en quittant le champ : une seule etape d'annulation par modification. */
export function Text({ value, onSet, rows, label, ...more }: { value: string; onSet: (s: string) => void; rows?: number; label: string; title?: string; placeholder?: string; maxLength?: number }) {
  const p = { 'aria-label': label, value, ...more, onChange: (e: Event) => { const v = (e.currentTarget as HTMLInputElement).value; if (v !== value) onSet(v); } };
  return rows ? <textarea rows={rows} {...p} /> : <input {...p} />;
}

const byName = (a: Option, b: Option) => a[1].localeCompare(b[1], 'fr');
/** Listes en francais, calculees une seule fois, quand les noms sont charges. */
const once = <T,>(f: () => T) => { let v: T | undefined; return () => v ??= f(); };
export const SPECIES = once(() => dex.species.all().filter(s => s.num >= 1 && s.num <= 649 && !s.forme).map((s): Option => [s.id, speciesName(s.id)]).sort(byName));
export const MOVES = once(() => dex.moves.all().filter(m => m.num > 0 && m.gen <= 5 && m.isNonstandard !== 'Future' && m.isNonstandard !== 'CAP').map((m): Option => [m.id, moveName(m.id)]).sort(byName));
export const ITEMS = once(() => dex.items.all().filter(i => i.num > 0 && i.gen <= 5 && i.isNonstandard !== 'Future' && i.isNonstandard !== 'CAP').map((i): Option => [i.id, itemName(i.id)]).sort(byName));
export const ABILITIES = (species: string): Option[] => [...new Set(Object.values(dex.species.get(species).abilities))].map((a): Option => { const id = dex.abilities.get(a).id; return [id, abilityName(id)]; });

const learned = new Map<string, Set<string>>();
/** Attaques accessibles jusqu'a la 5e generation, pre-evolutions comprises. */
export function learnable(species: string): Set<string> {
  let out = learned.get(species);
  if (!out) {
    learned.set(species, out = new Set());
    for (let s = dex.species.get(species); s.exists; s = dex.species.get(s.prevo)) {
      for (const [id, how] of Object.entries(dex.species.getLearnsetData(s.id).learnset ?? {})) if (how.some(h => Number(h[0]) <= 5)) out.add(id);
      if (!s.prevo) break;
    }
  }
  return out;
}
