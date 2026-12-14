/** Musique du jeu : lit les morceaux du pack et les confie au fil audio. Sans son disponible, le jeu continue en silence. */
import table from '../../content/music.json';
import type { Pack } from '../world/assets.ts';
import { eventTrack, placeTrack, variant, type Jingle, type Moment } from './soundtrack.ts';
import { decodeWave, type Region, type Song } from './synth.ts';
import type { AudioOrder } from './worklet.ts';
import workletUrl from './worklet.ts?worker&url';

const KEY = 'hydrogen.musique';
/** Secondes dans une nouvelle zone avant de changer de morceau : pas de va-et-vient a la limite. */
const SETTLE = 1.2;

export class Music {
  /** Morceau demande. */
  current = '';
  pack: Pack | null = null;
  private ctx: AudioContext | null = null;
  /** Sortie finale, apres le volume. */
  out: GainNode | null = null;
  private deck: AudioWorkletNode | null = null;
  private level: number;
  private place = '';
  private sent = '';
  private timer = 0;

  constructor() {
    const v = Number(localStorage.getItem(KEY) ?? 0.5);
    this.level = v >= 0 && v <= 1 ? v : 0.5;
    // Les navigateurs interdisent le son avant le premier clic ou la premiere touche.
    const wake = () => {
      removeEventListener('pointerdown', wake, true);
      removeEventListener('keydown', wake, true);
      this.open().catch(e => console.warn('Pas de musique', e));
    };
    addEventListener('pointerdown', wake, true);
    addEventListener('keydown', wake, true);
    document.addEventListener('visibilitychange', () => { void (document.hidden ? this.ctx?.suspend() : this.ctx?.resume()); });
  }

  private async open(): Promise<void> {
    const ctx = this.ctx = new AudioContext({ latencyHint: 'playback' });
    await ctx.audioWorklet.addModule(workletUrl);
    this.out = new GainNode(ctx, { gain: this.level ** 2 });
    this.out.connect(ctx.destination);
    this.deck = new AudioWorkletNode(ctx, 'hydrogen', { numberOfInputs: 0, outputChannelCount: [2] });
    this.deck.connect(this.out);
    this.send();
  }

  get volume(): number { return this.level; }
  set volume(v: number) {
    this.level = v;
    localStorage.setItem(KEY, String(v));
    // L'oreille percoit le volume de facon non lineaire.
    if (this.out && this.ctx) this.out.gain.setTargetAtTime(v ** 2, this.ctx.currentTime, 0.03);
  }

  title(): void { this.place = ''; this.want(table.title); }

  /** A appeler a chaque changement du jeu. */
  follow(m: Moment): void {
    const before = this.place;
    this.place = placeTrack(table, m) ?? (this.place || variant(table.default, m.night));
    const event = eventTrack(table, m);
    this.want(event ?? this.place, !event && this.current === before && !!before);
  }

  private want(id: string, calm = false): void {
    if (id === this.current) return;
    this.current = id;
    clearTimeout(this.timer);
    if (calm) this.timer = window.setTimeout(() => this.send(1), SETTLE * 1000); else this.send();
  }

  /** Ecoute dans l'editeur. */
  try(id: string): void { this.place = ''; this.want(id); }
  silence(): void { this.try(''); }

  private send(fade = 0.25): void {
    if (!this.deck || this.sent === this.current) return;
    this.sent = this.current;
    this.post('music', this.current, fade);
  }

  jingle(name: Jingle): void { if (this.deck) this.post('jingle', table.jingles[name], 0); }

  private post(slot: AudioOrder['slot'], id: string, fade: number): void {
    const found = this.read(id), waves = Object.values(found?.song.waves ?? {});
    this.deck!.port.postMessage({ slot, song: found?.song ?? null, gain: found?.gain ?? 1, fade } satisfies AudioOrder, waves.map(w => w.data.buffer as ArrayBuffer));
  }

  private read(id: string): { song: Song; gain: number } | null {
    const path = `son/${id}.json`;
    if (!this.pack?.has(path)) return null;
    const s = JSON.parse(new TextDecoder().decode(this.pack.bytes(path))) as { seq: string; volume: number; gain: number; instruments: Record<number, Region[]> };
    const used = new Set(Object.values(s.instruments).flat().filter(r => r.kind === 'wave').map(r => r.wave));
    const waves = Object.fromEntries([...used].filter(n => n >= 0).map(n => [n, decodeWave(this.pack!.bytes(`son/onde/${n}`))]));
    return { song: { seq: Uint8Array.from(atob(s.seq), c => c.charCodeAt(0)), volume: s.volume, instruments: s.instruments, waves }, gain: s.gain };
  }
}
