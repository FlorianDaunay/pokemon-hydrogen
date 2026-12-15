/** Tourne dans le fil audio du navigateur : la musique ne saccade pas quand le jeu travaille. */
import { Player, type Song } from './synth.ts';

export type AudioOrder = { slot: 'music' | 'jingle' | 'effect'; song: Song | null; gain: number; /** Extinction du morceau precedent, en secondes. */ fade: number };
/** Un bruitage ne dure jamais plus que ca, meme s'il boucle. */
const EFFECT_SECONDS = 3;

declare const sampleRate: number;
declare function registerProcessor(name: string, c: unknown): void;
declare class AudioWorkletProcessor { readonly port: MessagePort }

/** Adoucit les pointes au lieu de les couper. */
const limit = (x: number) => { const a = Math.abs(x); return a < 0.7 ? x : Math.sign(x) * (0.7 + 0.3 * Math.tanh((a - 0.7) / 0.3)); };

class Deck extends AudioWorkletProcessor {
  private music: Player | null = null;
  private jingle: Player | null = null;
  /** Bruitages en cours, par-dessus la musique : lecteur, volume, echantillons restants. */
  private effects: { p: Player; gain: number; left: number }[] = [];
  private next: AudioOrder | null = null;
  private gain = 1;
  private jingleGain = 1;
  /** Volume du morceau en cours, et sa variation par bloc. */
  private level = 1;
  private slope = 0;
  private l = new Float32Array(128);
  private r = new Float32Array(128);

  constructor() {
    super();
    this.port.onmessage = ({ data }: MessageEvent<AudioOrder>) => {
      if (data.slot === 'effect') { if (data.song && this.effects.length < 6) this.effects.push({ p: new Player(data.song, sampleRate), gain: data.gain, left: EFFECT_SECONDS * sampleRate }); return; }
      if (data.slot === 'jingle') { this.jingle = data.song && new Player(data.song, sampleRate); this.jingleGain = data.gain; return; }
      this.next = data;
      if (!this.music || this.music.ended) this.swap();
      else this.slope = -128 / sampleRate / Math.max(0.01, data.fade);
    };
  }

  private swap(): void {
    const n = this.next!;
    this.next = null;
    this.music = n.song && new Player(n.song, sampleRate);
    this.gain = n.gain;
    this.level = 1;
    this.slope = 0;
  }

  process(_: unknown, [[left, right]]: Float32Array[][]): boolean {
    const n = left.length;
    if (this.l.length < n) { this.l = new Float32Array(n); this.r = new Float32Array(n); }
    const { l, r } = this;
    l.fill(0); r.fill(0);
    // Un jingle met la musique en pause, comme dans les jeux ; elle revient ensuite en douceur.
    if (this.jingle) {
      this.jingle.render(l, r, n, this.jingleGain);
      if (this.next) this.swap();
      if (this.jingle.ended) { this.jingle = null; this.level = 0; this.slope = n / sampleRate / 0.5; }
    } else if (this.music) {
      this.music.render(l, r, n, this.gain);
      const from = this.level;
      this.level = Math.max(0, Math.min(1, from + this.slope));
      for (let i = 0; i < n; i++) { const g = from + (this.level - from) * i / n; l[i] *= g; r[i] *= g; }
      if (this.level === 1 && this.slope > 0) this.slope = 0;
      if (this.next && (this.level === 0 || this.music.ended)) this.swap();
    } else if (this.next) this.swap();
    for (const e of this.effects) {
      e.p.render(l, r, n, e.gain * Math.min(1, e.left / (0.2 * sampleRate)));
      e.left -= n;
    }
    this.effects = this.effects.filter(e => !e.p.ended && e.left > 0);
    for (let i = 0; i < n; i++) { left[i] = limit(l[i]); if (right) right[i] = limit(r[i]); }
    return true;
  }
}
registerProcessor('hydrogen', Deck);
