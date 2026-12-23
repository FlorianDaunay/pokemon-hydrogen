/** Musique du jeu : lit les morceaux du pack et les confie au fil audio. Sans son disponible, le jeu continue en silence. */
import table from '../../content/music.json';
import type { Pack } from '../world/assets.ts';
import { eventTrack, placeTrack, variant, type Effect, type Jingle, type Moment } from './soundtrack.ts';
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
  /** Baisse la musique pendant un cri. */
  private duck: GainNode | null = null;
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
    this.duck = new GainNode(ctx, { gain: 1 });
    this.deck.connect(this.duck).connect(this.out);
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
    const has = (id: string) => !this.pack || this.pack.has(`son/${id}.json`);
    this.place = placeTrack(table, m, has) ?? (this.place || variant(table.default, m.night));
    const event = eventTrack(table, m, has);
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

  /** Bruitage par-dessus la musique. Un pack sans bruitages reste muet. */
  effect(name: Effect): void { if (this.deck && this.pack?.has(`son/${table.effects[name]}.json`)) this.post('effect', table.effects[name], 0); }

  /** Bruitage d'une attaque : le sien dans Platine, sinon celui de son type. */
  move(num: number, type: string): void {
    if (!this.deck || !this.pack) return;
    if (!this.moveSounds) this.moveSounds = new Set(this.pack.has('data/move-sounds.json') ? JSON.parse(new TextDecoder().decode(this.pack.bytes('data/move-sounds.json'))) as number[] : []);
    const id = this.moveSounds.has(num) ? `pl.SE_DP_W${String(num).padStart(3, '0')}` : table.typeSounds[type as keyof typeof table.typeSounds];
    if (id && this.pack.has(`son/${id}.json`)) this.post('effect', id, 0);
  }
  private moveSounds: Set<number> | null = null;

  /** Cri d'un Pokemon : `rate` plus bas pour un Pokemon K.O., comme dans les jeux. La musique baisse le temps du cri. */
  cry(num: number, rate = 1): void {
    const pack = this.pack, ctx = this.ctx;
    if (!pack || !ctx || !this.out || !pack.has(`son/cri/${num}`)) return;
    if (!this.cryGains) this.cryGains = pack.has('son/cris.json') ? JSON.parse(new TextDecoder().decode(pack.bytes('son/cris.json'))) as number[] : [];
    const w = decodeWave(pack.bytes(`son/cri/${num}`)), buffer = ctx.createBuffer(1, w.data.length, w.rate), ch = buffer.getChannelData(0);
    for (let i = 0; i < w.data.length; i++) ch[i] = w.data[i] / 32768;
    const src = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate }), gain = new GainNode(ctx, { gain: Math.min(4, this.cryGains[num] ?? 1) });
    src.connect(gain).connect(this.out);
    const ends = ctx.currentTime + buffer.duration / rate;
    this.duck?.gain.setTargetAtTime(0.35, ctx.currentTime, 0.03);
    this.duck?.gain.setTargetAtTime(1, ends, 0.15);
    src.start();
  }
  private cryGains: number[] | null = null;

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
