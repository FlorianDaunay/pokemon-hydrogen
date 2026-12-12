/**
 * Synthetiseur compatible avec le format sonore des jeux DS : joue une partition (SSEQ) avec ses instruments.
 * Sans dependance au navigateur : tourne dans l'AudioWorklet (worklet.ts) comme dans les tests.
 */
export interface Wave { data: Int16Array; rate: number; /** Premier echantillon de la boucle, ou -1. */ loop: number }
/** Instrument sur une plage de notes. `kind` : echantillon, onde carree ou bruit. `wave` : numero d'echantillon ou forme de l'onde carree. */
export interface Region { low: number; high: number; kind: 'wave' | 'pulse' | 'noise'; wave: number; base: number; adsr: [number, number, number, number]; pan: number }
export interface Song { seq: Uint8Array; volume: number; instruments: Record<number, Region[]>; waves: Record<number, Wave> }

/** Horloge de la puce : 192 pas par seconde. Un temps dure 48 ticks. */
const CLOCK = 192, SILENCE = -92544, MAX_VOICES = 32;
/** Volume (0 a 127) vers dixiemes de decibel. */
const DB = Array.from({ length: 128 }, (_, i) => i ? Math.max(-723, Math.floor(400 * Math.log10(i / 127))) : -32768);
const db = (v: number) => DB[v < 0 ? 0 : v > 127 ? 127 : v];
const ATTACK = [0x00, 0x01, 0x05, 0x0e, 0x1a, 0x26, 0x33, 0x3f, 0x49, 0x54, 0x5c, 0x64, 0x6d, 0x74, 0x7b, 0x7f, 0x84, 0x89, 0x8f];
const attackRate = (a: number) => a < 109 ? 255 - a : ATTACK[127 - a];
const fallRate = (f: number) => f === 127 ? 0xffff : f === 126 ? 0x3c00 : f < 50 ? f * 2 + 1 : Math.floor(0x1e00 / (126 - f));
/** Frequence du do central, note de reference des ondes carrees et du bruit. */
const C4 = 261.63;

class Track {
  pos: number;
  on = true;
  wait = 0;
  /** Note sans duree fixee : la piste attend qu'elle s'eteigne. */
  hold: Voice | null = null;
  prog = 0;
  volume = 127; expression = 127; pan = 64; bend = 0; bendRange = 2; transpose = 0;
  mono = true; tie = false; tied: Voice | null = null;
  porta = false; portaKey = 60; portaTime = 0; sweep = 0;
  adsr: (number | null)[] = [null, null, null, null];
  lfo = { depth: 0, speed: 16, kind: 0, range: 1, delay: 0 };
  stack: { pos: number; loops: number }[] = [];
  cond = true;
  constructor(pos: number) { this.pos = pos; }
}

class Voice {
  track: Track;
  region: Region;
  wave: Wave | null;
  key = 0; velocity = 0;
  /** Ticks restants, -1 : jusqu'a nouvel ordre. */
  length = 0;
  attack = 0; decay = 0; sustain = 0; release = 0;
  state: 'attack' | 'decay' | 'sustain' | 'release' = 'attack';
  level = SILENCE;
  sweep = 0; sweepLength = 0; sweepAt = 0; autoSweep = true;
  lfoAt = 0; lfoWait = 0;
  at = 0; step = 0;
  left = 0; right = 0; toLeft = 0; toRight = 0; fresh = true; dead = false;
  noise = 0x7fff; bit = 1;
  constructor(track: Track, region: Region, wave: Wave | null) { this.track = track; this.region = region; this.wave = wave; }
}

export class Player {
  /** Tous les instruments sont eteints et la partition est finie. */
  ended = false;
  private song: Song;
  private sampleRate: number;
  private tracks: (Track | null)[] = Array(16).fill(null);
  private voices: Voice[] = [];
  private vars = new Int16Array(32).fill(-1);
  private tempo = 120;
  private ticks = 0;
  private master = 127;
  private until = 0;
  private seed = 0x12345678;

  constructor(song: Song, sampleRate: number) {
    this.song = song;
    this.sampleRate = sampleRate;
    this.tracks[0] = new Track(0);
  }

  /** Ajoute `n` echantillons stereo aux tampons. */
  render(left: Float32Array, right: Float32Array, n = left.length, gain = 1): void {
    for (let at = 0; at < n && !this.ended;) {
      if (this.until < 1) { this.until += this.sampleRate / CLOCK; this.clock(); }
      const count = Math.min(n - at, Math.floor(this.until));
      for (const v of this.voices) this.mix(v, left, right, at, count, gain);
      this.until -= count;
      at += count;
    }
  }

  private clock(): void {
    this.ticks += this.tempo;
    for (; this.ticks >= 240; this.ticks -= 240) this.tick();
    for (const v of this.voices) this.update(v);
    this.voices = this.voices.filter(v => !v.dead);
    if (!this.voices.length && !this.tracks.some(t => t?.on)) this.ended = true;
  }

  private tick(): void {
    for (const v of this.voices) {
      if (v.length > 0 && --v.length === 0) v.state = 'release';
      if (!v.autoSweep && v.sweepAt < v.sweepLength) v.sweepAt++;
    }
    for (let i = 0; i < 16; i++) {
      const t = this.tracks[i];
      if (!t?.on) continue;
      if (t.hold) { if (!t.hold.dead) continue; t.hold = null; }
      if (t.wait > 0 && --t.wait > 0) continue;
      for (let guard = 0; t.on && !t.wait && !t.hold; guard++) {
        if (guard > 5000) { t.on = false; break; } // partition illisible
        this.command(t);
      }
    }
  }

  private u8(t: Track): number { return this.song.seq[t.pos++] ?? 0xff; }
  private s16(t: Track): number { const a = this.u8(t), b = this.u8(t); return ((a | b << 8) << 16) >> 16; }
  private u24(t: Track): number { const a = this.u8(t), b = this.u8(t), c = this.u8(t); return a | b << 8 | c << 16; }
  private vlq(t: Track): number { let v = 0, b: number; do { b = this.u8(t); v = v << 7 | b & 127; } while (b & 128); return v; }
  private random(): number { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed >>> 16; }

  private command(t: Track): void {
    let c = this.u8(t);
    let run = true, given: number | null = null;
    if (c === 0xa2) { c = this.u8(t); run = t.cond; }
    /** Dernier parametre remplace par un tirage ou par une variable. */
    let special = 0;
    if (c === 0xa0 || c === 0xa1) { special = c; c = this.u8(t); }
    const last = (read: () => number): number => {
      if (special === 0xa0) { const lo = this.s16(t), hi = this.s16(t); given = lo + (this.random() * (hi - lo + 1) >> 16); }
      else if (special === 0xa1) given = this.vars[this.u8(t) & 31];
      else given = read();
      return given;
    };
    const byte = () => last(() => this.u8(t)), signed = () => last(() => this.u8(t) << 24 >> 24);

    if (c < 0x80) {
      const velocity = this.u8(t), length = last(() => this.vlq(t));
      if (run) this.note(t, c, velocity, length);
      return;
    }
    switch (c) {
      case 0x80: { const n = last(() => this.vlq(t)); if (run) t.wait = n; return; }
      case 0x81: { const n = last(() => this.vlq(t)); if (run) t.prog = n & 0x7fff; return; }
      case 0x93: { const n = this.u8(t) & 15, pos = this.u24(t); if (run) this.tracks[n] = new Track(pos); return; }
      case 0x94: { const pos = this.u24(t); if (run) t.pos = pos; return; }
      case 0x95: { const pos = this.u24(t); if (run) { t.stack.push({ pos: t.pos, loops: -1 }); t.pos = pos; } return; }
      case 0xfd: if (run) { const s = t.stack.pop(); if (s) t.pos = s.pos; } return;
      case 0xd4: { const loops = byte(); if (run) t.stack.push({ pos: t.pos, loops }); return; }
      case 0xfc: {
        const s = t.stack.at(-1);
        if (!run || !s) return;
        if (s.loops === 0) t.pos = s.pos; // boucle sans fin
        else if (--s.loops > 0) t.pos = s.pos; else t.stack.pop();
        return;
      }
      case 0xfe: this.u8(t); this.u8(t); return;
      case 0xff: if (run) t.on = false; return;
      case 0xe0: { const n = last(() => this.s16(t)); if (run) t.lfo.delay = n; return; }
      case 0xe1: { const n = last(() => this.s16(t)); if (run) this.tempo = n; return; }
      case 0xe3: { const n = last(() => this.s16(t)); if (run) t.sweep = n; return; }
    }
    if (c >= 0xb0 && c <= 0xbd) {
      const i = this.u8(t) & 31, n = last(() => this.s16(t)), v = this.vars;
      if (!run) return;
      switch (c) {
        case 0xb0: v[i] = n; break; case 0xb1: v[i] += n; break; case 0xb2: v[i] -= n; break; case 0xb3: v[i] *= n; break;
        case 0xb4: if (n) v[i] = Math.trunc(v[i] / n); break; case 0xb5: v[i] = n < 0 ? v[i] >> -n : v[i] << n; break;
        case 0xb6: v[i] = n < 0 ? -(this.random() * (1 - n) >> 16) : this.random() * (n + 1) >> 16; break;
        case 0xb8: t.cond = v[i] === n; break; case 0xb9: t.cond = v[i] >= n; break; case 0xba: t.cond = v[i] > n; break;
        case 0xbb: t.cond = v[i] <= n; break; case 0xbc: t.cond = v[i] < n; break; case 0xbd: t.cond = v[i] !== n; break;
      }
      return;
    }
    if (c < 0xc0 || c > 0xdf) { t.on = false; return; }
    const n = c === 0xc3 || c === 0xc4 ? signed() : byte();
    if (!run) return;
    switch (c) {
      case 0xc0: t.pan = n; break;
      case 0xc1: t.volume = n; break;
      case 0xc2: this.master = n; break;
      case 0xc3: t.transpose = n; break;
      case 0xc4: t.bend = n; break;
      case 0xc5: t.bendRange = n; break;
      case 0xc7: t.mono = !!n; break;
      case 0xc8: t.tie = !!n; if (t.tied) { t.tied.state = 'release'; t.tied = null; } break;
      case 0xc9: t.portaKey = n + t.transpose; t.porta = true; break;
      case 0xca: t.lfo.depth = n; break;
      case 0xcb: t.lfo.speed = n; break;
      case 0xcc: t.lfo.kind = n; break;
      case 0xcd: t.lfo.range = n; break;
      case 0xce: t.porta = !!n; break;
      case 0xcf: t.portaTime = n; break;
      case 0xd0: case 0xd1: case 0xd2: case 0xd3: t.adsr[c - 0xd0] = n; break;
      case 0xd5: t.expression = n; break;
      // c6 priorite, d6 trace : sans effet ici.
    }
  }

  private note(t: Track, note: number, velocity: number, length: number): void {
    const key = Math.max(0, Math.min(127, note + t.transpose));
    const region = this.song.instruments[t.prog]?.find(r => key >= r.low && key <= r.high);
    if (t.mono) t.wait = length;
    const wave = region?.kind === 'wave' ? this.song.waves[region.wave] ?? null : null;
    if (!region || (region.kind === 'wave' && !wave)) return;
    let v = t.tie && t.tied && !t.tied.dead ? t.tied : null;
    if (!v) {
      v = new Voice(t, region, wave);
      if (this.voices.length >= MAX_VOICES) this.steal();
      this.voices.push(v);
      if (t.tie) t.tied = v;
    }
    const [a, d, s, r] = region.adsr.map((x, i) => t.adsr[i] ?? x);
    v.key = key; v.velocity = velocity;
    v.length = t.tie || length <= 0 ? -1 : length;
    v.attack = attackRate(a & 127); v.decay = fallRate(d & 127); v.sustain = db(s) * 128; v.release = fallRate(r & 127);
    v.lfoAt = 0; v.lfoWait = t.lfo.delay;
    v.sweep = t.sweep + (t.porta ? (t.portaKey - key) * 64 : 0);
    v.autoSweep = !!t.portaTime; v.sweepAt = 0;
    v.sweepLength = t.portaTime ? (t.portaTime * t.portaTime * Math.abs(v.sweep)) >> 11 : Math.max(0, length);
    t.portaKey = key;
    if (t.mono && length <= 0 && !t.tie) t.hold = v;
  }

  /** Trop de notes : la moins audible laisse sa place, en commencant par celles qui s'eteignent. */
  private steal(): void {
    const score = (v: Voice) => (v.state === 'release' ? 0 : 1) + v.toLeft + v.toRight;
    this.voices.splice(this.voices.reduce((b, v, i, all) => score(v) < score(all[b]) ? i : b, 0), 1)[0].dead = true;
  }

  private update(v: Voice): void {
    if (v.dead) return;
    const t = v.track;
    if (v.state === 'attack') {
      const was = v.level;
      v.level = -((-v.level * v.attack) >> 8);
      if (v.level === was && v.level < 0) v.level++;
      if (v.level >= 0) { v.level = 0; v.state = 'decay'; }
    } else if (v.state === 'decay') {
      v.level -= v.decay;
      if (v.level <= v.sustain) { v.level = v.sustain; v.state = 'sustain'; }
    } else if (v.state === 'release') v.level -= v.release;
    if (v.level <= SILENCE && v.state !== 'attack') { v.dead = true; return; }

    let wobble = 0;
    if (v.lfoWait > 0) v.lfoWait--;
    else if (t.lfo.depth) {
      wobble = Math.sin((v.lfoAt >> 8) * Math.PI / 64) * 127 * t.lfo.depth * t.lfo.range / 16384;
      v.lfoAt = (v.lfoAt + t.lfo.speed * 64) % 0x8000;
    }
    let pitch = (v.key - v.region.base) * 64 + t.bend * t.bendRange / 2 + (t.lfo.kind === 0 ? wobble * 64 : 0);
    if (v.sweep && v.sweepAt < v.sweepLength) {
      pitch += v.sweep * (v.sweepLength - v.sweepAt) / v.sweepLength;
      if (v.autoSweep) v.sweepAt++;
    }
    const ratio = 2 ** (pitch / 768);
    // Ondes carrees et bruit : 8 positions par periode.
    v.step = (v.wave ? v.wave.rate : C4 * 8) * ratio / this.sampleRate;

    const loud = (v.level >> 7) + db(v.velocity) + db(t.volume) + db(t.expression) + db(this.master) + db(this.song.volume) + (t.lfo.kind === 1 ? wobble * 60 : 0);
    if (loud <= -723 && v.state === 'release') { v.dead = true; return; }
    const g = loud <= -723 ? 0 : 10 ** (Math.min(0, loud) / 200);
    const pan = Math.max(0, Math.min(127, t.pan + v.region.pan - 64 + (t.lfo.kind === 2 ? wobble * 64 : 0))) / 127;
    v.toLeft = g * (1 - pan);
    v.toRight = g * pan;
    if (v.fresh) { v.fresh = false; v.left = v.toLeft; v.right = v.toRight; }
  }

  private mix(v: Voice, left: Float32Array, right: Float32Array, from: number, count: number, gain: number): void {
    if (v.dead) return;
    const span = this.sampleRate / CLOCK, dl = (v.toLeft - v.left) / span, dr = (v.toRight - v.right) / span;
    let { at, left: l, right: r } = v;
    const { step, wave } = v;
    for (let i = from, end = from + count; i < end; i++) {
      let s: number;
      if (wave) {
        const d = wave.data, n = d.length;
        if (at >= n) {
          if (wave.loop < 0) { v.dead = true; break; }
          at = wave.loop + (at - n) % (n - wave.loop);
        }
        // Interpolation cubique, bouclee.
        const k = at | 0, f = at - k, next = (j: number) => j < n ? d[j] : wave.loop < 0 ? 0 : d[wave.loop + (j - n) % (n - wave.loop)];
        const a = k ? d[k - 1] : d[0], b = d[k], c = next(k + 1), e = next(k + 2);
        s = (b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - e + f * (3 * (b - c) + e - a)))) / 32768;
        at += step;
      } else {
        // Moyenne de quatre positions : adoucit les aigus.
        s = 0;
        for (let q = 0; q < 4; q++) {
          at += step / 4;
          if (v.region.kind === 'pulse') { at %= 8; s += at >= 7 - v.region.wave ? 0.25 : -0.25; }
          else { while (at >= 1) { at--; v.bit = v.noise & 1 ? -1 : 1; v.noise = v.noise & 1 ? (v.noise >> 1) ^ 0x6000 : v.noise >> 1; } s += v.bit * 0.25; }
        }
      }
      left[i] += s * l * gain; right[i] += s * r * gain;
      l += dl; r += dr;
    }
    v.at = at; v.left = l; v.right = r;
    // Fin du pas : on retombe exactement sur la valeur visee.
    if (Math.abs(v.toLeft - l) < Math.abs(dl)) v.left = v.toLeft;
    if (Math.abs(v.toRight - r) < Math.abs(dr)) v.right = v.toRight;
  }
}

const STEPS = Array.from({ length: 89 }, (_, i) => Math.min(32767, [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767][i]));
const SHIFT = [-1, -1, -1, -1, 2, 4, 6, 8];

/** Echantillon DS (SWAV sans en-tete de fichier) : type, boucle, frequence, debut de boucle, longueur, donnees. */
export function decodeWave(b: Uint8Array): Wave {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), type = b[0], start = v.getUint16(6, true), size = Math.min((start + v.getUint32(8, true)) * 4, b.length - 12);
  const rate = v.getUint16(2, true);
  let data: Int16Array, loop: number;
  if (type === 2) {
    data = new Int16Array(Math.max(0, size - 4) * 2);
    let s = v.getInt16(12, true), i = Math.min(88, v.getUint16(14, true) & 127);
    for (let n = 0; n < data.length; n++) {
      const c = b[16 + (n >> 1)] >> (n & 1) * 4 & 15, step = STEPS[i];
      const d = (step >> 3) + (c & 1 ? step >> 2 : 0) + (c & 2 ? step >> 1 : 0) + (c & 4 ? step : 0);
      s = Math.max(-32767, Math.min(32767, c & 8 ? s - d : s + d));
      i = Math.max(0, Math.min(88, i + SHIFT[c & 7]));
      data[n] = s;
    }
    loop = start * 8 - 8;
  } else if (type === 1) { data = Int16Array.from({ length: size >> 1 }, (_, n) => v.getInt16(12 + n * 2, true)); loop = start * 2; }
  else { data = Int16Array.from({ length: size }, (_, n) => v.getInt8(12 + n) << 8); loop = start * 4; }
  loop = Math.max(0, loop);
  return { data, rate, loop: b[1] && loop < data.length ? loop : -1 };
}
