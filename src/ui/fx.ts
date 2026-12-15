/**
 * Animations des attaques, dessinees par le code sur un calque au-dessus du combat.
 * La forme vient du genre d'attaque (coup, tranche, rayon...), la matiere de son type (flammes, bulles, eclairs...).
 */
import { dex } from '../game/mons.ts';

export type Who = 'me' | 'foe';
type Pt = { x: number; y: number };
export type Style = 'strike' | 'slash' | 'bite' | 'throw' | 'shot' | 'beam' | 'rain' | 'quake' | 'wave' | 'sound' | 'drain' | 'aura' | 'cast';

/** Couleurs de la matiere de chaque type : principale, claire, sombre. */
const MATTER: Record<string, [string, string, string]> = {
  Normal: ['#f4f1e6', '#ffffff', '#a8a28c'], Fire: ['#ff7a1a', '#ffe14a', '#c4300c'], Water: ['#3f9cff', '#bfe6ff', '#1d5bc4'], Electric: ['#ffe03a', '#fffbd0', '#d89a00'],
  Grass: ['#4fc24a', '#c6f28a', '#23782a'], Ice: ['#8fe8ff', '#f2feff', '#3ab0d8'], Fighting: ['#e0582c', '#ffc08a', '#8c2a10'], Poison: ['#b04fd8', '#e7b2ff', '#6a1f8c'],
  Ground: ['#c99a52', '#ecd29a', '#7a5524'], Flying: ['#cfe2ff', '#ffffff', '#7f9fd8'], Psychic: ['#ff5aa8', '#ffc4e2', '#b01f6a'], Bug: ['#a6c22a', '#e2f28a', '#5f7a10'],
  Rock: ['#b0a070', '#e0d4a8', '#6a5f3a'], Ghost: ['#7a5ad0', '#c4b0ff', '#2f1f6a'], Dragon: ['#6a5aff', '#c0b4ff', '#2f1fa8'], Dark: ['#4a3a4a', '#a08aa0', '#120a12'],
  Steel: ['#c4ccd8', '#ffffff', '#6a7a8c'], Fairy: ['#ff9ad8', '#fff0fa', '#d85aa8'],
};
type Shape = 'flame' | 'drop' | 'leaf' | 'shard' | 'star' | 'spark' | 'rock' | 'ring' | 'wisp' | 'crescent' | 'orb' | 'heart' | 'note' | 'z' | 'arrow' | 'dust';
/** Particule propre a chaque type. */
const GRAIN: Record<string, Shape> = {
  Normal: 'star', Fire: 'flame', Water: 'drop', Electric: 'spark', Grass: 'leaf', Ice: 'shard', Fighting: 'star', Poison: 'orb', Ground: 'dust', Flying: 'crescent',
  Psychic: 'ring', Bug: 'orb', Rock: 'rock', Ghost: 'wisp', Dragon: 'flame', Dark: 'crescent', Steel: 'star', Fairy: 'heart',
};

const SLASH = /slash|cut|claw|scratch|blade|scissor|razor|furycutter|aerialace|airslash|crosschop|psychocut|shadowclaw|dragonclaw|metalclaw|falseswipe|furyswipes|crushclaw|nightslash|xscissor|sacredsword|secretsword|aircutter/;
const BEAM = /beam|ray|cannon|flamethrower|hydropump|watergun|bubblebeam|dragonbreath|dracometeor|focusblast|darkpulse|dragonpulse|waterpulse|aurasphere|signal|zapcannon|technoblast|searingshot|fusionflare|fusionbolt|vcreate|blastburn|hydrocannon|frenzyplant|roaroftime|spacialrend|judgment|psystrike|blueflare|boltstrike|thunderbolt|chargebeam|mirrorshot|flashcannon|lusterpurge|mistball|steameruption|moonblast|dazzlinggleam/;
const SKY = new Set(['thunder', 'blizzard', 'rockslide', 'stoneedge', 'hail', 'meteormash', 'dracometeor', 'hurricane', 'leafstorm', 'petalblizzard', 'rockwrecker', 'iciclecrash', 'firespin', 'magmastorm', 'sandtomb', 'whirlpool', 'razorleaf', 'magicalleaf', 'thunderwave', 'spikes', 'stealthrock', 'toxicspikes', 'sludgebomb', 'gunkshot', 'avalanche', 'skyattack', 'skydrop', 'bounce', 'fly', 'dive', 'dig', 'shadowforce', 'phantomforce', 'futuresight', 'doomdesire', 'heatwave', 'icywind', 'powdersnow', 'sheercold']);
const QUAKE = new Set(['earthquake', 'magnitude', 'bulldoze', 'earthpower', 'fissure', 'stomp', 'stompingtantrum', 'drillrun', 'rototiller', 'mudsport']);
const WAVE = new Set(['surf', 'muddywater', 'sludgewave', 'discharge', 'lavaplume', 'heatwave', 'boomburst', 'hypervoice', 'twister', 'icywind', 'blizzard', 'petaldance', 'outrage', 'thrash', 'brine', 'waterspout', 'eruption', 'explosion', 'selfdestruct', 'surf', 'ominouswind', 'silverwind', 'gust', 'whirlwind', 'razorwind', 'tailwind', 'defog']);
const DRAIN = new Set(['absorb', 'megadrain', 'gigadrain', 'leechlife', 'drainpunch', 'dreameater', 'hornleech', 'leechseed', 'paraboliccharge', 'drainingkiss', 'oblivionwing', 'painsplit', 'strengthsap']);

/** Genre d'animation d'une attaque. */
export function styleOf(id: string): Style {
  const m = dex.moves.get(id), self = ['self', 'allySide', 'allyTeam', 'adjacentAllyOrSelf', 'allies'].includes(m.target);
  if (DRAIN.has(m.id)) return 'drain';
  if (m.category === 'Status') return self ? 'aura' : m.flags.sound ? 'sound' : 'cast';
  if (QUAKE.has(m.id)) return 'quake';
  if (m.flags.sound) return 'sound';
  if (WAVE.has(m.id)) return 'wave';
  if (SKY.has(m.id)) return 'rain';
  if (m.flags.bite) return 'bite';
  if (SLASH.test(m.id)) return 'slash';
  if (m.flags.contact) return 'strike';
  if (BEAM.test(m.id)) return 'beam';
  return m.category === 'Physical' ? 'throw' : 'shot';
}

interface Thing { born: number; life: number; draw(c: CanvasRenderingContext2D, k: number, now: number): void }

/** Calque d'animation. Les coordonnees sont celles de la scene (256 x 144), mises a l'echelle au dessin. */
export class Fx {
  private things: Thing[] = [];
  private now = 0;
  private raf = 0;
  private fast = false;
  private wake: (() => void)[] = [];
  private canvas: HTMLCanvasElement;
  private where: (who: Who) => Pt;
  private shake: (ms: number, px: number) => void;
  constructor(canvas: HTMLCanvasElement, where: (who: Who) => Pt, shake: (ms: number, px: number) => void) { this.canvas = canvas; this.where = where; this.shake = shake; }

  /** Termine tout de suite l'animation en cours (le joueur presse). */
  hurry(): void { this.fast = true; this.things = []; for (const w of this.wake.splice(0)) w(); }
  stop(): void { cancelAnimationFrame(this.raf); this.raf = 0; this.things = []; for (const w of this.wake.splice(0)) w(); }

  private add(life: number, draw: Thing['draw'], delay = 0): void {
    if (this.fast) return;
    if (!this.raf) { this.now = performance.now(); this.raf = requestAnimationFrame(t => this.frame(t)); }
    this.things.push({ born: this.now + delay, life, draw });
  }
  private wait(ms: number): Promise<void> {
    if (this.fast) return Promise.resolve();
    return new Promise(ok => { const done = () => { clearTimeout(id); this.wake = this.wake.filter(w => w !== done); ok(); }, id = setTimeout(done, ms); this.wake.push(done); });
  }
  private frame(t: number): void {
    this.now = t;
    const c = this.canvas.getContext('2d')!, w = this.canvas.width, h = this.canvas.height;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    c.setTransform(w / 256, 0, 0, h / 144, 0, 0);
    this.things = this.things.filter(x => t - x.born < x.life);
    for (const x of this.things) if (t >= x.born) { c.save(); x.draw(c, Math.min(1, (t - x.born) / x.life), t); c.restore(); }
    this.raf = this.things.length ? requestAnimationFrame(n => this.frame(n)) : 0;
    if (!this.raf) c.clearRect(0, 0, 256, 144);
  }

  // --- Briques ---

  /** Une particule : position de depart, vitesse (px/s), gravite, rotation. */
  private grain(shape: Shape, type: string, at: Pt, o: { vx?: number; vy?: number; g?: number; size?: number; life?: number; delay?: number; spin?: number; tint?: number; grow?: number } = {}): void {
    const [base, light, dark] = MATTER[type] ?? MATTER.Normal, tint = [base, light, dark][o.tint ?? (Math.random() < 0.3 ? 1 : 0)];
    const vx = o.vx ?? 0, vy = o.vy ?? 0, g = o.g ?? 0, size = o.size ?? 4, spin = o.spin ?? (Math.random() - 0.5) * 8, rot0 = Math.random() * Math.PI * 2, grow = o.grow ?? 0;
    this.add(o.life ?? 600, (c, k) => {
      const s = k * (o.life ?? 600) / 1000, x = at.x + vx * s, y = at.y + vy * s + g * s * s / 2;
      c.translate(x, y);
      c.rotate(rot0 + spin * s);
      c.globalAlpha = k < 0.7 ? 1 : (1 - k) / 0.3;
      drawShape(c, shape, size * (1 + grow * k), tint, light, dark, k);
    }, o.delay ?? 0);
  }
  /** Gerbe de particules autour d'un point. */
  private burst(type: string, at: Pt, n = 10, speed = 60, shape = GRAIN[type] ?? 'star', delay = 0): void {
    for (let i = 0; i < n; i++) {
      const a = Math.PI * 2 * i / n + Math.random() * 0.5, v = speed * (0.6 + Math.random() * 0.6);
      this.grain(shape, type, at, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: shape === 'flame' || shape === 'wisp' ? -60 : shape === 'drop' || shape === 'rock' || shape === 'dust' ? 120 : 0, size: 3 + Math.random() * 3, life: 450 + Math.random() * 250, delay });
    }
  }
  /** Eclat blanc et colore, au point d'impact. */
  private flash(type: string, at: Pt, size = 22, delay = 0): void {
    const [base, light] = MATTER[type] ?? MATTER.Normal;
    this.add(260, (c, k) => {
      c.globalAlpha = 1 - k;
      c.translate(at.x, at.y);
      c.scale(0.4 + k, 0.4 + k);
      star(c, size, 8, 0.45, light);
      c.globalCompositeOperation = 'lighter';
      const r = c.createRadialGradient(0, 0, 0, 0, 0, size);
      r.addColorStop(0, '#fff'); r.addColorStop(0.4, base); r.addColorStop(1, 'transparent');
      c.fillStyle = r; c.beginPath(); c.arc(0, 0, size, 0, Math.PI * 2); c.fill();
    }, delay);
  }
  /** Voile colore sur tout l'ecran. */
  private tint(color: string, ms = 300, alpha = 0.25): void {
    this.add(ms, (c, k) => { c.globalAlpha = alpha * Math.sin(k * Math.PI); c.fillStyle = color; c.fillRect(0, 0, 256, 144); });
  }

  // --- Attaques ---

  async move(id: string, from: Who, to: Who): Promise<void> {
    this.fast = false;
    const m = dex.moves.get(id), type = m.type, style = styleOf(id), a = this.where(from), b = this.where(to), shape = GRAIN[type] ?? 'star';
    const [base, light] = MATTER[type] ?? MATTER.Normal;
    switch (style) {
      case 'strike':
        this.flash(type, b, 22);
        this.burst(type, b, 9, 70);
        if (m.flags.punch) this.grain('star', 'Normal', b, { size: 10, life: 260, tint: 1 });
        await this.wait(320); break;
      case 'slash':
        for (let i = 0; i < 3; i++) this.add(220, (c, k) => {
          const o = (i - 1) * 11, len = 46 * Math.min(1, k * 2.2);
          c.globalAlpha = 1 - Math.max(0, k - 0.5) * 2; c.lineCap = 'round';
          c.strokeStyle = type === 'Normal' ? '#fff' : base; c.lineWidth = 4; c.shadowColor = '#fff'; c.shadowBlur = 6;
          c.beginPath(); c.moveTo(b.x - 23 + o, b.y - 23); c.lineTo(b.x - 23 + o + len, b.y - 23 + len); c.stroke();
          c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke();
        }, i * 70);
        this.burst(type, b, 6, 50, shape, 180);
        await this.wait(420); break;
      case 'bite':
        for (const side of [-1, 1]) this.add(320, (c, k) => {
          const close = Math.min(1, k * 1.6), y = b.y + side * (30 - 24 * close);
          c.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.4; c.fillStyle = '#fff'; c.strokeStyle = '#222'; c.lineWidth = 1.2;
          // Machoire en arc : les crocs du milieu sont les plus longs.
          c.beginPath(); c.moveTo(b.x - 26, y + side * 4); c.quadraticCurveTo(b.x, y + side * 12, b.x + 26, y + side * 4); c.lineTo(b.x + 26, y); c.quadraticCurveTo(b.x, y + side * 8, b.x - 26, y); c.closePath(); c.fillStyle = MATTER[type]?.[2] ?? '#333'; c.fill();
          c.fillStyle = '#fff';
          for (let t = -2; t <= 2; t++) { const long = 12 - Math.abs(t) * 2, x = b.x + t * 10, by = y + side * (6 - Math.abs(t) * 1.5); c.beginPath(); c.moveTo(x - 4.5, by); c.lineTo(x, by - side * long); c.lineTo(x + 4.5, by); c.closePath(); c.fill(); c.stroke(); }
        });
        this.flash(type, b, 16, 200);
        await this.wait(420); break;
      case 'throw': case 'shot': {
        // Une seule grosse boule pour les Balls Ombre et autres bombes.
        const big = /ball|bomb|sphere|blast/.test(m.id), n = big ? 1 : style === 'shot' ? 5 : 3, ms = big ? 420 : 340;
        for (let i = 0; i < n; i++) this.add(ms, (c, k) => {
          const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * (style === 'throw' ? 28 : 8);
          c.translate(x, y); c.rotate(k * 8);
          drawShape(c, big ? 'orb' : shape, big ? 11 : style === 'throw' ? 6 : 5, base, light, MATTER[type]?.[2] ?? '#000', k);
        }, i * 70);
        await this.wait(ms);
        this.flash(type, b, 18);
        this.burst(type, b, 8, 55);
        await this.wait(260 + n * 50); break;
      }
      case 'beam':
        this.add(560, (c, k, t) => {
          const grow = Math.min(1, k * 3), x = a.x + (b.x - a.x) * grow, y = a.y + (b.y - a.y) * grow, w = 5 + Math.sin(t / 30) * 1.5;
          if (type === 'Electric') { bolt(c, a.x, a.y, x, y, base, light, k > 0.75 ? (1 - k) / 0.25 : 1); return; }
          c.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1; c.lineCap = 'round'; c.globalCompositeOperation = 'lighter';
          for (const [width, color] of [[w * 2.2, base], [w, light], [w * 0.4, '#fff']] as const) { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(x, y); c.stroke(); }
        });
        for (let i = 0; i < 8; i++) { const k = Math.random(); this.grain(shape, type, { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }, { vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, delay: 120 + i * 40, life: 320 }); }
        await this.wait(200);
        this.flash(type, b, 24); this.burst(type, b, 10, 60, shape, 100);
        await this.wait(420); break;
      case 'rain':
        if (type === 'Electric') for (let i = 0; i < 3; i++) this.add(240, (c, k) => bolt(c, b.x + (i - 1) * 10, 0, b.x + (i - 1) * 4, b.y, base, light, 1 - k), i * 90);
        else for (let i = 0; i < 16; i++) this.grain(shape, type, { x: b.x + (Math.random() - 0.5) * 60, y: -10 - Math.random() * 30 }, { vy: 180 + Math.random() * 60, size: 4 + Math.random() * 3, life: 560, delay: i * 30 });
        await this.wait(380);
        this.flash(type, b, 20); this.burst(type, b, 8, 50);
        await this.wait(380); break;
      case 'quake':
        this.shake(600, 3);
        for (let i = 0; i < 14; i++) this.grain(type === 'Ground' ? 'rock' : shape, type, { x: b.x + (Math.random() - 0.5) * 70, y: b.y + 22 }, { vy: -90 - Math.random() * 60, vx: (Math.random() - 0.5) * 40, g: 320, size: 3 + Math.random() * 3, life: 620, delay: i * 25 });
        this.tint(MATTER[type]?.[2] ?? '#000', 600, 0.2);
        await this.wait(650); break;
      case 'wave':
        this.add(700, (c, k, t) => {
          // Un mur de matiere qui traverse l'ecran, crete claire et bouillonnante.
          const dir = from === 'me' ? 1 : -1, x = -30 + 330 * k, cx = dir > 0 ? x : 256 - x, back = cx - 120 * dir;
          c.globalAlpha = Math.min(1, Math.sin(k * Math.PI) * 1.6) * 0.85;
          const g = c.createLinearGradient(back, 0, cx, 0);
          g.addColorStop(0, 'transparent'); g.addColorStop(0.35, MATTER[type]?.[2] ?? base); g.addColorStop(0.8, base); g.addColorStop(1, light);
          c.fillStyle = g;
          c.beginPath(); c.moveTo(back, 144);
          for (let y = 144; y >= 4; y -= 8) c.lineTo(cx + dir * (Math.sin(y / 14 + t / 90) * 5 - (144 - y) * 0.08), y);
          c.lineTo(back, 4); c.closePath(); c.fill();
          c.strokeStyle = light; c.lineWidth = 3; c.globalAlpha *= 0.9;
          c.beginPath(); for (let y = 144; y >= 4; y -= 8) c.lineTo(cx + dir * (Math.sin(y / 14 + t / 90) * 5 - (144 - y) * 0.08), y); c.stroke();
        });
        for (let i = 0; i < 10; i++) this.grain(shape, type, { x: (from === 'me' ? 0 : 256) + (from === 'me' ? 1 : -1) * i * 24, y: 40 + Math.random() * 80 }, { vy: -30, delay: i * 50, life: 400 });
        await this.wait(380); this.burst(type, b, 8, 50); await this.wait(300); break;
      case 'sound':
        for (let i = 0; i < 4; i++) this.add(480, (c, k) => {
          c.globalAlpha = 1 - k; c.strokeStyle = light; c.lineWidth = 2; c.shadowColor = base; c.shadowBlur = 4;
          const x = a.x + (b.x - a.x) * k * 0.8, y = a.y + (b.y - a.y) * k * 0.8;
          c.beginPath(); c.arc(x, y, 6 + k * 18, 0, Math.PI * 2); c.stroke();
        }, i * 90);
        if (m.category === 'Status') for (let i = 0; i < 4; i++) this.grain('note', type, { x: a.x + (b.x - a.x) * i / 4, y: a.y + (b.y - a.y) * i / 4 - 10 }, { vy: -25, delay: i * 80, size: 5, tint: 1 });
        else { await this.wait(300); this.flash(type, b, 18); }
        await this.wait(420); break;
      case 'drain':
        if (m.category !== 'Status') { this.flash(type, b, 16); await this.wait(150); }
        for (let i = 0; i < 8; i++) this.add(520, (c, k) => {
          const s = i / 8, x = b.x + (a.x - b.x) * k + Math.sin(k * 6 + s * 6) * 8, y = b.y + (a.y - b.y) * k - Math.sin(k * Math.PI) * 18;
          c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - k * 0.5;
          c.translate(x, y);
          drawShape(c, 'orb', 4, '#7ef07a', '#e6ffd8', '#2f8f2a', k);
        }, i * 55);
        await this.wait(560); this.burst('Grass', a, 6, 30, 'spark'); await this.wait(200); break;
      case 'aura':
        for (let i = 0; i < 3; i++) this.add(520, (c, k) => {
          c.globalAlpha = (1 - k) * 0.9; c.strokeStyle = base; c.lineWidth = 2.5; c.shadowColor = light; c.shadowBlur = 8;
          c.beginPath(); c.ellipse(a.x, a.y + 14 - k * 30, 22 - k * 6, 6, 0, 0, Math.PI * 2); c.stroke();
        }, i * 130);
        for (let i = 0; i < 8; i++) this.grain(shape === 'star' ? 'spark' : shape, type, { x: a.x + (Math.random() - 0.5) * 34, y: a.y + 10 }, { vy: -50 - Math.random() * 30, life: 600, delay: i * 50 });
        await this.wait(700); break;
      case 'cast':
        for (let i = 0; i < 10; i++) {
          const ang = Math.PI * 2 * i / 10;
          this.add(460, (c, k) => {
            const r = 34 * (1 - k), x = b.x + Math.cos(ang + k * 3) * r, y = b.y + Math.sin(ang + k * 3) * r * 0.7;
            c.translate(x, y); c.globalAlpha = 0.4 + k * 0.6;
            drawShape(c, shape, 4, base, light, MATTER[type]?.[2] ?? '#000', k);
          }, i * 20);
        }
        await this.wait(460); this.flash(type, b, 14); await this.wait(260); break;
    }
  }

  /** Statut inflige. */
  async status(who: Who, s: string): Promise<void> {
    this.fast = false;
    const at = this.where(who);
    if (s === 'brn') for (let i = 0; i < 10; i++) this.grain('flame', 'Fire', { x: at.x + (Math.random() - 0.5) * 40, y: at.y + 16 }, { vy: -40, g: -40, delay: i * 40, size: 5 });
    else if (s === 'par') for (let i = 0; i < 4; i++) this.add(200, (c, k) => bolt(c, at.x - 20 + i * 12, at.y - 20, at.x - 14 + i * 10, at.y + 16, '#ffe03a', '#fffbd0', 1 - k), i * 80);
    else if (s === 'psn' || s === 'tox') for (let i = 0; i < 10; i++) this.grain('orb', 'Poison', { x: at.x + (Math.random() - 0.5) * 40, y: at.y + 10 }, { vy: -35, delay: i * 50, size: 3 + Math.random() * 3 });
    else if (s === 'slp') for (let i = 0; i < 3; i++) this.grain('z', 'Normal', { x: at.x + 12, y: at.y - 10 }, { vx: 18, vy: -24, spin: 0, delay: i * 220, size: 7 + i * 2, life: 800, tint: 0 });
    else if (s === 'frz') { this.tint('#bff4ff', 400, 0.3); for (let i = 0; i < 10; i++) this.grain('shard', 'Ice', { x: at.x + (Math.random() - 0.5) * 44, y: at.y + (Math.random() - 0.5) * 40 }, { delay: i * 30, size: 5 }); }
    await this.wait(620);
  }

  /** Statistique qui monte ou baisse. */
  async stat(who: Who, up: boolean): Promise<void> {
    this.fast = false;
    const at = this.where(who), color = up ? '#ff5a3a' : '#3a8aff';
    for (let i = 0; i < 9; i++) {
      const x = at.x + (i % 3 - 1) * 14 + (Math.random() - 0.5) * 6;
      this.add(560, (c, k) => {
        const y = at.y + (up ? 18 - k * 40 : -22 + k * 40);
        c.globalAlpha = Math.sin(k * Math.PI); c.translate(x, y); if (!up) c.rotate(Math.PI);
        drawShape(c, 'arrow', 5, color, '#fff', color, k);
      }, i * 45);
    }
    await this.wait(700);
  }

  /** Eclat d'une Ball qui s'ouvre, ou etoiles d'une capture reussie. */
  open(at: Pt): void { this.fast = false; this.flash('Normal', at, 26); this.burst('Normal', at, 10, 70, 'spark'); }
  stars(at: Pt): void { this.fast = false; for (let i = 0; i < 3; i++) this.grain('star', 'Electric', at, { vx: (i - 1) * 40, vy: -70, g: 160, size: 6, life: 800, tint: 1, spin: 4 }); }
  /** Lumiere qui aspire le Pokemon dans la Ball. */
  absorb(from: Pt, to: Pt): void {
    this.fast = false;
    this.add(260, (c, k) => {
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - k * 0.6;
      const g = c.createLinearGradient(from.x, from.y, to.x, to.y); g.addColorStop(0, '#fff'); g.addColorStop(1, '#ff8a8a');
      c.strokeStyle = g; c.lineWidth = 10 * (1 - k) + 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(from.x, from.y); c.lineTo(to.x, to.y); c.stroke();
    });
  }
}

function star(c: CanvasRenderingContext2D, r: number, points: number, inner: number, color: string): void {
  c.fillStyle = color; c.beginPath();
  for (let i = 0; i < points * 2; i++) { const a = Math.PI * i / points - Math.PI / 2, d = i % 2 ? r * inner : r; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
  c.closePath(); c.fill();
}

function bolt(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, base: string, light: string, alpha: number): void {
  c.save(); c.globalAlpha = alpha; c.lineJoin = 'round'; c.globalCompositeOperation = 'lighter';
  const pts: Pt[] = [{ x: x0, y: y0 }];
  // Zigzag perpendiculaire au trajet.
  const len = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
  for (let i = 1; i < 7; i++) { const k = i / 7, j = (Math.random() - 0.5) * 14; pts.push({ x: x0 + (x1 - x0) * k + nx * j, y: y0 + (y1 - y0) * k + ny * j }); }
  pts.push({ x: x1, y: y1 });
  for (const [w, col] of [[5, base], [2, light]] as const) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (const p of pts) c.lineTo(p.x, p.y); c.stroke(); }
  c.restore();
}

/** Dessine une particule centree sur l'origine. */
function drawShape(c: CanvasRenderingContext2D, shape: Shape, s: number, base: string, light: string, dark: string, k: number): void {
  c.fillStyle = base; c.strokeStyle = dark; c.lineWidth = 1;
  switch (shape) {
    case 'flame': {
      const g = c.createRadialGradient(0, s * 0.4, 0, 0, 0, s * 1.4); g.addColorStop(0, light); g.addColorStop(0.5, base); g.addColorStop(1, 'transparent');
      c.fillStyle = g; c.beginPath(); c.moveTo(0, -s * 1.6); c.quadraticCurveTo(s, -s * 0.2, s * 0.7, s * 0.6); c.quadraticCurveTo(0, s * 1.3, -s * 0.7, s * 0.6); c.quadraticCurveTo(-s, -s * 0.2, 0, -s * 1.6); c.fill(); break;
    }
    case 'drop': c.beginPath(); c.moveTo(0, -s * 1.3); c.quadraticCurveTo(s, 0, 0, s); c.quadraticCurveTo(-s, 0, 0, -s * 1.3); c.fill(); c.fillStyle = light; c.beginPath(); c.arc(-s * 0.3, 0, s * 0.25, 0, Math.PI * 2); c.fill(); break;
    case 'leaf': c.beginPath(); c.ellipse(0, 0, s * 1.3, s * 0.55, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = dark; c.beginPath(); c.moveTo(-s * 1.2, 0); c.lineTo(s * 1.2, 0); c.stroke(); break;
    case 'shard': c.beginPath(); c.moveTo(0, -s * 1.5); c.lineTo(s * 0.5, 0); c.lineTo(0, s * 1.5); c.lineTo(-s * 0.5, 0); c.closePath(); c.fill(); c.fillStyle = light; c.fillRect(-s * 0.1, -s, s * 0.2, s); break;
    case 'star': star(c, s * 1.2, 5, 0.45, base); break;
    case 'spark': c.globalCompositeOperation = 'lighter'; star(c, s * 1.2, 4, 0.25, light); break;
    case 'rock': c.beginPath(); c.moveTo(-s, -s * 0.4); c.lineTo(-s * 0.3, -s); c.lineTo(s * 0.8, -s * 0.6); c.lineTo(s, s * 0.5); c.lineTo(-s * 0.2, s); c.lineTo(-s * 0.9, s * 0.4); c.closePath(); c.fill(); c.stroke(); break;
    case 'ring': c.strokeStyle = base; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, s * (0.6 + k), 0, Math.PI * 2); c.stroke(); break;
    case 'wisp': { c.globalAlpha *= 0.8; const g = c.createRadialGradient(0, 0, 0, 0, 0, s * 1.5); g.addColorStop(0, light); g.addColorStop(0.5, base); g.addColorStop(1, 'transparent'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, s * 1.5, 0, Math.PI * 2); c.fill(); break; }
    case 'crescent': c.beginPath(); c.arc(0, 0, s * 1.2, -1.2, 1.2); c.arc(-s * 0.5, 0, s * 1.1, 1.0, -1.0, true); c.closePath(); c.fill(); break;
    case 'orb': c.beginPath(); c.arc(0, 0, s, 0, Math.PI * 2); c.fill(); c.fillStyle = light; c.beginPath(); c.arc(-s * 0.35, -s * 0.35, s * 0.35, 0, Math.PI * 2); c.fill(); break;
    case 'heart': c.beginPath(); c.moveTo(0, s); c.bezierCurveTo(-s * 1.6, -s * 0.2, -s * 0.6, -s * 1.4, 0, -s * 0.5); c.bezierCurveTo(s * 0.6, -s * 1.4, s * 1.6, -s * 0.2, 0, s); c.fill(); break;
    case 'note': c.fillStyle = light; c.beginPath(); c.ellipse(0, s * 0.6, s * 0.6, s * 0.45, -0.4, 0, Math.PI * 2); c.fill(); c.fillRect(s * 0.4, -s, s * 0.2, s * 1.6); c.fillRect(s * 0.4, -s, s * 0.7, s * 0.3); break;
    case 'z': c.fillStyle = '#fff'; c.strokeStyle = '#334'; c.lineWidth = 1.5; c.font = `bold ${s * 2.4}px sans-serif`; c.strokeText('Z', -s, s); c.fillText('Z', -s, s); break;
    case 'arrow': c.beginPath(); c.moveTo(0, -s * 1.5); c.lineTo(s, -s * 0.2); c.lineTo(s * 0.4, -s * 0.2); c.lineTo(s * 0.4, s * 1.3); c.lineTo(-s * 0.4, s * 1.3); c.lineTo(-s * 0.4, -s * 0.2); c.lineTo(-s, -s * 0.2); c.closePath(); c.fill(); c.strokeStyle = light; c.stroke(); break;
    case 'dust': { c.globalAlpha *= 0.7; const g = c.createRadialGradient(0, 0, 0, 0, 0, s * 1.6); g.addColorStop(0, light); g.addColorStop(1, 'transparent'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, s * 1.6, 0, Math.PI * 2); c.fill(); break; }
  }
}
