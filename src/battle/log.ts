/** Traduit le journal du simulateur en evenements a jouer : textes francais, PV, entrees, coups. */
import { dex, maxHp } from '../game/mons.ts';
import type { Mon, StatusId } from '../game/types.ts';
import { abilityName, formName, itemName, monName, moveName, speciesName, typeName } from '../ui/names.ts';
import type { SideId } from './engine.ts';

export type Who = 'me' | 'foe';
export interface Look { species: string; gender: Mon['gender']; shiny: boolean; level: number; name: string; uid: string }
export type Ev =
  | { t: 'text'; text: string }
  | { t: 'in'; who: Who; look: Look; hp: number; max: number; status: StatusId }
  /** `mega` : nom de la forme obtenue. */
  | { t: 'look'; who: Who; species: string; mega?: string }
  /** `max` negatif : seul le statut change. */
  | { t: 'hp'; who: Who; hp: number; max: number; status: StatusId }
  /** Pokemon gueri hors du terrain ; sans `uid`, toute l'equipe. */
  | { t: 'cured'; who: Who; uid?: string }
  | { t: 'attack'; who: Who; move: string }
  /** `eff` : 1 super efficace, -1 pas tres efficace. */
  | { t: 'hit'; who: Who; type: string; eff?: 1 | -1 }
  | { t: 'boost'; who: Who; up: boolean }
  | { t: 'faint'; who: Who }
  | { t: 'ball'; ball: string; shakes: number; caught: boolean }
  | { t: 'exp'; uid: string; from: number; to: number }
  | { t: 'level'; uid: string; level: number; hp: number; max: number }
  | { t: 'learn'; uid: string; move: string }
  | { t: 'end' };

type Table = Record<string, string>;
const STAT: Table = { atk: "L'Attaque", def: 'La Défense', spa: "L'Attaque Spéciale", spd: 'La Défense Spéciale', spe: 'La Vitesse', accuracy: 'La Précision', evasion: "L'Esquive" };
const STATUS: Table = { brn: '{p} est brûlé !', par: '{p} est paralysé ! Il aura du mal à attaquer !', slp: "{p} s'endort !", frz: '{p} est gelé !', psn: '{p} est empoisonné !', tox: '{p} est gravement empoisonné !' };
const CURED: Table = { brn: "{p} n'est plus brûlé !", par: "{p} n'est plus paralysé !", slp: '{p} se réveille !', frz: "{p} n'est plus gelé !", psn: "{p} n'est plus empoisonné !", tox: "{p} n'est plus empoisonné !", confusion: "{p} n'est plus confus !" };
const DAMAGE: Table = {
  brn: '{p} souffre de sa brûlure !', psn: '{p} souffre du poison !', tox: '{p} souffre du poison !', confusion: 'Il se blesse dans sa confusion.', recoil: '{p} est blessé par le contrecoup !',
  leechseed: "Vampigraine draine l'énergie de {p} !", sandstorm: '{p} est blessé par la tempête de sable !', hail: '{p} est blessé par la grêle !', curse: '{p} est blessé par la malédiction !', nightmare: '{p} est prisonnier d’un cauchemar !',
  stealthrock: 'Des pierres pointues transpercent {p} !', spikes: '{p} est blessé par les picots !', lifeorb: '{p} perd un peu de ses PV !',
  roughskin: '{p} est blessé !', spikyshield: '{p} est blessé par les piquants !', infestation: '{p} est harcelé par l’essaim !', ironbarbs: '{p} est blessé !', aftermath: '{p} est blessé !', baddreams: '{p} est tourmenté !', highjumpkick: "{p} s'écrase au sol !", jumpkick: "{p} s'écrase au sol !",
};
const HEAL: Table = { drain: "{s} est vidé de son énergie !", wish: 'Le vœu se réalise !', ingrain: '{p} absorbe des nutriments avec ses racines !', aquaring: "Un voile d'eau entoure {p} et restaure ses PV !", healingwish: 'Le vœu de soin se réalise pour {p} !', lunardance: '{p} est baigné de lumière lunaire !' };
const START: Table = {
  confusion: '{p} devient confus !', substitute: '{p} crée un clone !', leechseed: '{p} est infecté !', curse: '{p} est maudit !', attract: '{p} est amoureux !', taunt: '{p} répond à la provocation !', encore: '{p} doit recommencer la même attaque !',
  torment: '{p} est tourmenté !', disable: '{m} de {p} est bloquée !', yawn: '{p} a sommeil !', nightmare: '{p} commence à cauchemarder !', ingrain: '{p} plante ses racines !', aquaring: "{p} s'entoure d'un voile d'eau !", focusenergy: '{p} se gonfle !',
  magnetrise: '{p} lévite sur un champ magnétique !', telekinesis: '{p} est soulevé !', embargo: "{p} ne peut plus utiliser d'objets !", healblock: '{p} ne peut plus guérir !', imprison: '{p} scelle les attaques de son adversaire !',
  perish3: 'Compteur K.O. de {p} : 3', perish2: 'Compteur K.O. de {p} : 2', perish1: 'Compteur K.O. de {p} : 1', perish0: 'Compteur K.O. de {p} : 0',
  bide: '{p} se concentre !', uproar: '{p} fait un brouhaha !', stockpile1: '{p} stocke : 1 !', stockpile2: '{p} stocke : 2 !', stockpile3: '{p} stocke : 3 !', flashfire: 'Les attaques Feu de {p} sont renforcées !', slowstart: "{p} n'arrive pas à se motiver !",
  foresight: '{p} est identifié !', miracleeye: '{p} est identifié !', smackdown: '{p} tombe au sol !', autotomize: '{p} devient agile !', gastroacid: 'Le talent de {p} est annulé !', futuresight: '{p} prévoit une attaque !', doomdesire: '{p} prévoit une attaque !', mimic: '{p} apprend {m} !', powertrick: '{p} échange son Attaque et sa Défense !', lockedmove: '{p} se déchaîne !',
};
const END: Table = {
  confusion: "{p} n'est plus confus !", substitute: 'Le clone de {p} disparaît...', leechseed: '{p} est libéré de Vampigraine !', attract: "{p} n'est plus amoureux !", taunt: '{p} ne répond plus à la provocation !', encore: "{p} n'est plus obligé de se répéter !", torment: "{p} n'est plus tourmenté !",
  disable: "L'attaque de {p} n'est plus bloquée !", magnetrise: '{p} retombe au sol !', telekinesis: '{p} retombe au sol !', embargo: '{p} peut à nouveau utiliser des objets !', healblock: '{p} peut à nouveau guérir !', bide: '{p} relâche son énergie !', uproar: '{p} se calme.',
  stockpile: "L'effet du stockage de {p} s'estompe !", slowstart: '{p} se motive enfin !', futuresight: "{p} subit l'attaque prévue !", doomdesire: "{p} subit l'attaque prévue !", yawn: '', illusion: "L'illusion de {p} se brise !",
};
const ACTIVATE: Table = {
  confusion: '{p} est confus !', attract: '{p} est amoureux de {s} !', protect: '{p} se protège !', detect: '{p} se protège !', substitute: 'Le clone prend le coup à la place de {p} !', endure: '{p} tient bon !', sturdy: '{p} tient bon grâce à {e} !', focusband: '{p} tient bon grâce à {e} !', focussash: '{p} tient bon grâce à {e} !',
  bide: '{p} se concentre !', splash: 'Mais rien ne se passe...', trapped: '{p} ne peut plus fuir !', struggle: "{p} n'a plus aucune attaque !", pursuit: '{p} est pris en chasse !', destinybond: '{p} emporte son adversaire avec lui !', grudge: '{m} de {p} perd tous ses PP !', spite: 'Les PP de {m} de {p} baissent !', payday: 'Il pleut des pièces !', magnitude: 'Ampleur {n} !',
  mist: '{p} est protégé par la brume !', safeguard: '{p} est protégé par {e} !', leppaberry: '{p} restaure les PP de {m} !', perishsong: 'Tous ceux qui ont entendu le chant tomberont K.O. dans trois tours !', lockon: '{p} est dans la ligne de mire de {s} !', mindreader: '{p} est dans la ligne de mire de {s} !', skillswap: '{p} échange son talent !', quickclaw: '{p} agit en premier grâce à {e} !', custapberry: '{p} agit en premier grâce à {e} !', forewarn: '{e} de {p} révèle {m} !', synchronize: '',
  bind: "{p} est pris dans l'étreinte de {s} !", wrap: '{p} est ligoté par {s} !', clamp: '{p} est pris dans le claquoir de {s} !', firespin: '{p} est pris dans le tourbillon !', whirlpool: '{p} est pris dans le tourbillon !', sandtomb: '{p} est pris dans le tourbillon de sable !', magmastorm: '{p} est pris dans le tourbillon !', guardsplit: '{p} partage sa garde !', powersplit: '{p} partage sa force !',
};
type Pair = Record<string, [string, string]>;
const SIDE: Pair = {
  reflect: ["{x} renforce l'équipe {q} !", "L'effet de {x} s'estompe pour l'équipe {q} !"], lightscreen: ["{x} renforce l'équipe {q} !", "L'effet de {x} s'estompe pour l'équipe {q} !"], safeguard: ["{x} recouvre l'équipe {q} !", "L'équipe {q} n'est plus protégée par {x} !"],
  mist: ["La brume enveloppe l'équipe {q} !", "La brume se dissipe autour de l'équipe {q} !"], tailwind: ["Un vent arrière souffle sur l'équipe {q} !", "Le vent arrière de l'équipe {q} s'arrête !"], luckychant: ["L'équipe {q} est protégée des coups critiques !", "L'équipe {q} n'est plus protégée des coups critiques !"],
  stickyweb: ["Une toile gluante s'étend autour de l'équipe {q} !", "La toile gluante autour de l'équipe {q} disparaît !"],
  spikes: ["Des picots s'éparpillent autour de l'équipe {q} !", "Les picots autour de l'équipe {q} disparaissent !"], toxicspikes: ["Des pics toxiques s'éparpillent autour de l'équipe {q} !", "Les pics toxiques autour de l'équipe {q} disparaissent !"], stealthrock: ["Des pierres pointues lévitent autour de l'équipe {q} !", "Les pierres pointues autour de l'équipe {q} disparaissent !"],
};
const FIELD: Pair = {
  trickroom: ['Les dimensions sont faussées !', 'Les dimensions redeviennent normales !'], gravity: ["La gravité s'intensifie !", 'La gravité redevient normale !'], wonderroom: ['Défense et Défense Spéciale sont inversées !', 'Les défenses redeviennent normales !'],
  mistyterrain: ['La brume recouvre le terrain !', 'La brume se dissipe.'], electricterrain: ['De l’électricité parcourt le terrain !', 'L’électricité se dissipe.'], grassyterrain: ['L’herbe envahit le terrain !', 'L’herbe disparaît.'], iondeluge: ['Un déluge d’ions recouvre le terrain !', ''],
  magicroom: ["Les objets n'ont plus aucun effet !", 'Les objets retrouvent leurs effets !'], mudsport: ["La puissance de l'électricité diminue !", ''], watersport: ['La puissance du feu diminue !', ''],
};
const WEATHER: Record<string, [string, string, string]> = {
  raindance: ['Il commence à pleuvoir !', 'La pluie continue de tomber.', "La pluie s'est arrêtée."], sunnyday: ['Le soleil brille !', 'Le soleil brille fort.', "Le soleil s'est affaibli."],
  sandstorm: ['Une tempête de sable se prépare !', 'La tempête de sable fait rage.', "La tempête de sable s'est calmée."], hail: ['Il commence à grêler !', 'La grêle continue de tomber.', "La grêle s'est arrêtée."],
};
const CANT: Table = {
  slp: '{p} dort profondément.', frz: '{p} est gelé ! Il ne peut plus attaquer !', par: '{p} est paralysé ! Il ne peut plus attaquer !', flinch: '{p} a la trouille ! Il ne peut plus attaquer !', recharge: '{p} doit se reposer !', attract: "L'amour empêche {p} d'agir !", truant: '{p} paresse !',
  focuspunch: '{p} perd sa concentration et ne peut pas attaquer !', taunt: '{p} ne peut pas utiliser {m} après la provocation !', disable: '{m} de {p} est bloquée !', gravity: '{p} ne peut pas utiliser {m} à cause de la gravité !', healblock: '{p} ne peut pas utiliser {m} !', imprison: '{p} ne peut pas utiliser {m} !', nopp: "Il n'y a plus de PP pour {m} !",
};
const PREPARE: Table = {
  solarbeam: '{p} absorbe la lumière !', fly: "{p} s'envole !", dig: '{p} se cache dans le sol !', dive: "{p} se cache sous l'eau !", bounce: '{p} bondit !', shadowforce: '{p} disparaît instantanément !', skullbash: '{p} baisse la tête !', razorwind: '{p} se prépare à lancer une bourrasque !',
  skyattack: "{p} est entouré d'une lumière intense !", skydrop: '{p} emporte {s} dans le ciel !', freezeshock: "{p} est entouré d'un éclair glacial !", iceburn: "{p} est entouré d'un air glacial !",
};
const SINGLE: Table = {
  protect: '{p} se protège !', detect: '{p} se protège !', endure: '{p} se prépare à tenir bon !', focuspunch: '{p} se concentre !', snatch: "{p} attend que l'ennemi agisse !", magiccoat: "{p} se couvre d'un voile magique !", destinybond: "{p} veut entraîner l'ennemi avec lui !", grudge: "{p} veut que l'ennemi garde rancune !", followme: "{p} attire l'attention !",
};
const ABILITY: Table = {
  pressure: '{p} exerce sa pression !', moldbreaker: '{p} brise le moule !', turboblaze: '{p} dégage une aura de flammes incandescentes !', teravolt: '{p} dégage une aura électrique instable !', airlock: 'Les effets de la météo disparaissent !', cloudnine: 'Les effets de la météo disparaissent !', unnerve: "L'équipe adverse est trop tendue pour manger des Baies !",
};

/** Majuscule en tete, et « d'Étourvol » plutot que « de Étourvol ». */
const upper = (s: string) => (s.charAt(0).toUpperCase() + s.slice(1)).replace(/\bde (?=[AEIOUÉÈÊÎÂÔŒ])/g, "d'");
/** `move: Leech Seed`, `item: Leftovers` -> nature et identifiant. */
const effect = (s: string | undefined): { kind: string; id: string } => {
  const m = /^(?:(move|item|ability|condition|pokemon): ?)?(.*)$/.exec(s ?? '')!;
  return { kind: m[1] ?? '', id: m[2].toLowerCase().replace(/[^a-z0-9]/g, '') };
};
const effectName = (s: string | undefined): string => {
  const { kind, id } = effect(s);
  if (!id) return '';
  if (kind === 'item' || (!kind && dex.items.get(id).exists && !dex.moves.get(id).exists)) return itemName(id);
  if (kind === 'ability' || (!kind && dex.abilities.get(id).exists)) return abilityName(id);
  return dex.moves.get(id).exists ? moveName(id) : s!;
};

export class Narrator {
  private me: SideId;
  private teams: Record<SideId, Mon[]>;
  /** Mot ajoute au nom adverse : « sauvage » ou « ennemi ». */
  private foeWord: string;
  private trainer: string | null;
  private last = '';
  /** Efficacite annoncee juste avant les degats. */
  private eff: 0 | 1 | -1 = 0;
  private weather = '';
  /** Textes a dire apres la baisse des PV. */
  private late: string[] = [];

  constructor(me: SideId, teams: Record<SideId, Mon[]>, foeWord: string, trainer: string | null) {
    this.me = me; this.teams = teams; this.foeWord = foeWord; this.trainer = trainer;
  }

  who(ident: string): Who { return ident.startsWith(this.me) ? 'me' : 'foe'; }
  mon(ident: string): Mon { return this.teams[ident.slice(0, 2) as SideId][Number(ident.split(': ')[1])]; }
  name(ident: string | undefined): string {
    if (!ident || !/^p[12]\w?: \d+$/.test(ident)) return '';
    const n = monName(this.mon(ident));
    return this.who(ident) === 'me' ? n : `${n} ${this.foeWord}`;
  }

  read(line: string): Ev[] {
    const [, kind, ...args] = line.split('|'), tags: Table = {}, a: string[] = [];
    for (const x of args) { const m = /^\[(\w+)\] ?(.*)$/.exec(x); if (m) tags[m[1]] = m[2]; else a.push(x); }
    const p = a[0] ?? '', out: Ev[] = [], from = effect(tags.from);
    const say = (template: string | undefined, extra: Table = {}) => {
      if (!template) return;
      const words: Table = { p: this.name(p), s: this.name(tags.of) || this.name(a[1]), e: effectName(tags.from ?? a[1]), q: p.startsWith(this.me) ? 'alliée' : 'adverse', ...extra };
      out.push({ t: 'text', text: upper(template.replace(/\{(\w)\}/g, (_, k: string) => words[k] ?? '')) });
    };
    const hp = (ident: string, cond: string) => {
      const [value, status] = cond.split(' '), [h, m] = value.split('/').map(Number);
      return { who: this.who(ident), hp: h, max: m || maxHp(this.mon(ident)), status: (status === 'fnt' ? '' : status ?? '') as StatusId };
    };
    const status = (s: string): Ev => ({ t: 'hp', who: this.who(p), hp: -1, max: -1, status: s as StatusId });
    const active = (ident: string) => /^p[12][a-c]:/.test(ident);
    const move = (name: string | undefined) => name ? moveName(dex.moves.get(name).id) : '';
    const item = () => itemName(dex.items.get(a[1]).id);
    const flush = () => { for (const text of this.late.splice(0)) out.push({ t: 'text', text }); };
    if (!['-damage', '-crit', '-supereffective', '-resisted', '-ohko', '-enditem', '-activate', '-heal'].includes(kind)) flush();

    switch (kind) {
      case 'switch': case 'drag': case 'replace': {
        const m = this.mon(p), [species, ...rest] = a[1].split(', ');
        const look: Look = {
          species: dex.species.get(species).id, gender: rest.includes('M') ? 'M' : rest.includes('F') ? 'F' : 'N', shiny: rest.includes('shiny'),
          level: Number(rest.find(x => /^L\d+$/.test(x))?.slice(1) ?? 100), name: formName(m, dex.species.get(species).id), uid: m.uid,
        };
        if (kind === 'drag') say('{p} est traîné au combat !');
        else if (kind === 'switch') say(this.who(p) === 'me' ? '{p} ! Go !' : this.trainer ? `${this.trainer} envoie ${monName(m)} !` : `Un ${look.name} sauvage apparaît !`);
        // Illusion rompue : le journal ne redonne pas les PV, ils ne changent pas.
        out.push(a[2] ? { t: 'in', ...hp(p, a[2]), look } : { t: 'in', who: this.who(p), hp: -1, max: -1, status: '', look });
        break;
      }
      case 'detailschange': case '-formechange': {
        const form = dex.species.get(a[1].split(',')[0]);
        if (form.isMega) {
          say('La Méga-Gemme de {p} réagit !');
          out.push({ t: 'look', who: this.who(p), species: form.id, mega: formName(this.mon(p), form.id) });
          say('{p} méga-évolue en {x} !', { x: speciesName(form.id) });
          break;
        }
        out.push({ t: 'look', who: this.who(p), species: form.id });
        say('{p} se transforme !');
        break;
      }
      case '-transform':
        out.push({ t: 'look', who: this.who(p), species: this.mon(a[1]).species });
        say('{p} se transforme en {x} !', { x: speciesName(this.mon(a[1]).species) });
        break;
      case 'move':
        this.last = dex.moves.get(a[1]).id;
        say('{p} utilise {m} !', { m: moveName(this.last) });
        if (!('still' in tags) && !('miss' in tags)) out.push({ t: 'attack', who: this.who(p), move: this.last });
        break;
      case 'cant': say(CANT[effect(a[1]).id] ?? '{p} ne peut pas agir !', { m: move(a[2]) }); break;
      case 'faint': out.push({ t: 'faint', who: this.who(p) }); say('{p} est K.O. !'); break;
      case '-fail': say(a[1] === 'unboost' ? 'Les stats de {p} ne baissent pas !' : STATUS[a[1]] ? "Cela n'a aucun effet sur {p} !" : 'Mais cela échoue !'); break;
      case '-notarget': say("Mais il n'y a pas de cible..."); break;
      case '-nothing': say('Mais rien ne se passe !'); break;
      case '-miss': say(a[1] ? "{s} évite l'attaque !" : '{p} rate son attaque !', { s: this.name(a[1]) }); break;
      case '-immune': say(from.kind === 'ability' ? "Ça n'affecte pas {p} grâce à {e} !" : "Ça n'affecte pas {p}..."); break;
      case '-crit': this.late.push('Coup critique !'); break;
      case '-supereffective': this.late.push("C'est super efficace !"); this.eff = 1; break;
      case '-resisted': this.late.push("Ce n'est pas très efficace..."); this.eff = -1; break;
      case '-ohko': this.late.push('K.O. en un coup !'); break;
      case '-damage':
        if (!active(p)) break;
        if (tags.from) say(DAMAGE[from.id] ?? '{p} est blessé par {e} !');
        else out.push({ t: 'hit', who: this.who(p), type: this.last ? dex.moves.get(this.last).type : 'Normal', ...this.eff && { eff: this.eff } });
        this.eff = 0;
        out.push({ t: 'hp', ...hp(p, a[1]) });
        if (!tags.from) flush();
        break;
      case '-heal':
        if (!active(p)) break;
        out.push({ t: 'hp', ...hp(p, a[1]) });
        flush();
        if (!('silent' in tags)) say(HEAL[from.id] ?? (from.kind === 'item' || from.kind === 'ability' ? '{p} récupère des PV grâce à {e} !' : '{p} récupère des PV !'));
        break;
      case '-sethp':
        for (let i = 0; i + 1 < a.length; i += 2) if (active(a[i])) out.push({ t: 'hp', ...hp(a[i], a[i + 1]) });
        if (from.id === 'painsplit' && !('silent' in tags)) say('Les adversaires partagent leurs PV !');
        break;
      case '-status': out.push(status(a[1])); say(from.id === 'rest' ? '{p} a dormi et est guéri !' : STATUS[a[1]]); break;
      case '-curestatus':
        if (!active(p)) { out.push({ t: 'cured', who: this.who(p), uid: this.mon(p).uid }); break; }
        out.push(status(''));
        if (!('silent' in tags)) say(CURED[a[1]]);
        break;
      case '-cureteam': out.push(status(''), { t: 'cured', who: this.who(p) }); say('Un son apaisant retentit !'); break;
      case '-boost': case '-unboost': {
        const n = Number(a[2]), plus = kind === '-boost';
        if (n > 0 && active(p)) out.push({ t: 'boost', who: this.who(p), up: plus });
        say(n === 0 ? `{x} de {p} ne peut plus ${plus ? 'augmenter' : 'baisser'} !` : `{x} de {p} ${plus ? 'augmente' : 'baisse'}${n === 1 ? '' : n === 2 ? ' beaucoup' : ' énormément'} !`, { x: STAT[a[1]] });
        break;
      }
      case '-setboost': say(from.id === 'angerpoint' ? '{p} est fou de rage ! Son Attaque est au maximum !' : '{p} maximise son Attaque !'); break;
      case '-swapboost': say('{p} échange ses changements de stats avec sa cible !'); break;
      case '-invertboost': say('Les changements de stats de {p} sont inversés !'); break;
      case '-copyboost': say('{p} copie les changements de stats de sa cible !'); break;
      case '-clearboost': case '-clearpositiveboost': say('Les changements de stats de {p} sont annulés !'); break;
      case '-clearnegativeboost': if (!('silent' in tags)) say('Les baisses de stats de {p} sont annulées !'); break;
      case '-clearallboost': say('Tous les changements de stats sont annulés !'); break;
      case '-weather': {
        const w = effect(a[0]).id;
        say(w === 'none' ? WEATHER[this.weather]?.[2] : WEATHER[w]?.['upkeep' in tags ? 1 : 0]);
        this.weather = w;
        break;
      }
      case '-fieldstart': case '-fieldend': say(FIELD[effect(a[0]).id]?.[kind === '-fieldend' ? 1 : 0]); break;
      case '-sidestart': case '-sideend': say(SIDE[effect(a[1]).id]?.[kind === '-sideend' ? 1 : 0], { x: effectName(a[1]) }); break;
      case '-start': {
        const { id } = effect(a[1]);
        if (id === 'typechange') say(!a[2] ? '{p} copie le type de {s} !' : '{p} prend le type {x} !', { x: (a[2] ?? '').split('/').filter(Boolean).map(typeName).join(' et ') });
        else say(id === 'confusion' && 'fatigue' in tags ? 'La fatigue rend {p} confus !' : START[id] ?? "{p} est sous l'effet de {x} !", { m: move(a[2]), x: effectName(a[1]) });
        break;
      }
      case '-end': {
        const { id } = effect(a[1]);
        if (!('silent' in tags)) say('partiallytrapped' in tags ? '{p} est libéré !' : END[id] ?? '{x} ne fait plus effet sur {p} !', { x: effectName(a[1]) });
        break;
      }
      case '-activate': {
        const { id } = effect(a[1]);
        if (id === 'substitute') out.push({ t: 'hit', who: this.who(p), type: 'Normal' });
        say(ACTIVATE[id] ?? (p ? '{x} de {p} fait effet !' : ''), { e: effectName(a[1]), x: effectName(a[1]), m: move(a[2]), n: a[2] ?? tags.number ?? '' });
        if (id === 'substitute') flush();
        break;
      }
      case '-singleturn': case '-singlemove': say(SINGLE[effect(a[1]).id]); break;
      case '-prepare': say(PREPARE[dex.moves.get(a[1]).id] ?? '{p} se prépare !', { s: this.name(a[2]) }); break;
      case '-hitcount': say(`Touché ${a[1]} fois !`); break;
      case '-item':
        say(from.id === 'frisk' ? '{p} est fouillé : {x} !' : from.id === 'thief' || from.id === 'covet' ? '{p} vole {x} !' : effect(a[1]).id === 'airballoon' && !tags.from ? '{p} flotte grâce à {x} !' : '{p} obtient {x} !', { x: item() });
        break;
      case '-enditem':
        if ('silent' in tags) break;
        say('eat' in tags ? '{p} mange {x} !' : from.id === 'knockoff' ? '{p} perd son objet : {x} !' : from.id === 'gem' ? "{x} renforce l'attaque de {p} !" : from.id === 'stealeat' ? '{s} mange {x} de {p} !'
          : effect(a[1]).id === 'focussash' ? '{p} tient bon grâce à {x} !' : effect(a[1]).id === 'airballoon' ? '{x} de {p} éclate !' : '{p} utilise {x} !', { x: item() });
        break;
      case '-ability': say(ABILITY[effect(a[1]).id] ?? (from.id === 'trace' ? '{p} copie {x} !' : '{x} de {p} fait effet !'), { x: abilityName(dex.abilities.get(a[1]).id) }); break;
      case '-endability': say('Le talent de {p} est annulé !'); break;
      case '-message': say(a[0]); break;
    }
    return out;
  }
}
