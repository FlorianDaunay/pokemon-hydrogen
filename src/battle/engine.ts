/** Enveloppe du simulateur Pokemon Showdown (Gen 6). Deterministe : meme graine et memes choix = meme combat. */
import { Battle, type Pokemon } from '@pkmn/sim';
import { basePp, dex, maxHp } from '../game/mons.ts';
import type { Mon, Stats, StatusId } from '../game/types.ts';

export type SideId = 'p1' | 'p2';
export type Choice = { move: string; mega?: boolean } | { switch: string };
export interface SideSetup { name: string; team: Mon[] }
/** Ligne du journal. `real` : vrai Pokemon quand la ligne le designe sous une Illusion (Zorua, Zoroark). */
export interface LogLine { line: string; real?: string }
export interface View {
  active: Mon; hp: number; maxHp: number; status: StatusId;
  moves: { id: string; pp: number; disabled: boolean }[];
  switches: string[];
  /** Remplacement obligatoire apres un K.O. */
  forced: boolean;
  trapped: boolean;
  /** Attaque imposee (Colere, charge, repos apres Ultralaser) : aucun autre choix possible. */
  locked: string | null;
  waiting: boolean;
  /** Forme que le Pokemon actif peut prendre ce tour-ci grace a sa gemme. */
  mega: string | null;
}

export class BattleEngine {
  private battle: Battle;
  private mons = new Map<Pokemon, Mon>();
  private read = 0;
  /** Rang dans le journal -> vrai Pokemon, pour les lignes ecrites sous une Illusion. */
  private real = new Map<number, string>();

  constructor(sides: Record<SideId, SideSetup>, seed: [number, number, number, number], weather?: string) {
    const spec = (s: SideSetup) => ({
      // Le nom est le rang dans l'equipe d'origine : le journal designe ainsi chaque Pokemon sans ambiguite.
      team: order(s.team).map(m => ({
        name: String(s.team.indexOf(m)), species: m.species, level: m.level, nature: m.nature, ability: m.ability,
        gender: m.gender, shiny: m.shiny, ivs: m.ivs, evs: m.evs, item: m.item ?? '', happiness: m.friendship, moves: m.moves.map(x => x.id),
      })),
    });
    this.battle = new Battle({ formatid: 'gen6customgame' as never, seed: seed as never, p1: { ...spec(sides.p1), name: 'p1' }, p2: { ...spec(sides.p2), name: 'p2' } });
    // Sous une Illusion, le journal nomme le Pokemon imite : on garde le vrai pour l'experience, l'amitie et les K.O.
    const add = this.battle.add.bind(this.battle);
    this.battle.add = (...parts: Parameters<Battle['add']>) => {
      const at = this.battle.log.length, p = parts[1] as Pokemon | undefined;
      add(...parts);
      if (p && typeof p === 'object' && 'illusion' in p && p.illusion) this.real.set(at, `${p.side.id}a: ${p.name}`);
    };
    for (const id of ['p1', 'p2'] as const) order(sides[id].team).forEach((m, i) => {
      const p = this.battle[id].pokemon[i];
      this.mons.set(p, m);
      p.hp = Math.min(m.hp, p.maxhp);
      // Deja K.O. : present pour un eventuel Rappel.
      if (!p.hp) p.fainted = true;
      if (m.status && p.hp) {
        const nap = this.battle.random(2, 5);
        p.status = m.status as never;
        p.statusState = this.battle.initEffectState({ id: m.status, target: p, ...m.status === 'slp' ? { startTime: nap, time: nap } : {} });
      }
      // Showdown donne les PP au maximum d'ameliorations : on remet les valeurs reelles.
      p.baseMoveSlots.forEach((slot, k) => { slot.maxpp = basePp(slot.id); slot.pp = Math.min(slot.maxpp, m.moves[k].pp); });
      p.clearVolatile();
    });
    for (const id of ['p1', 'p2'] as const) if (this.battle[id].requestState === 'teampreview') this.battle.choose(id, 'default');
    // Meteo de la region : elle dure tout le combat, sauf si un talent ou une attaque la remplace.
    if (weather && !this.battle.field.weather) {
      this.battle.field.setWeather(weather as never, 'debug');
      this.battle.field.weatherState.duration = 0;
    }
    // Le simulateur compte toute l'equipe au lancement : sans ceci, un K.O. d'avant le combat l'empecherait de finir.
    for (const id of ['p1', 'p2'] as const) this.battle[id].pokemonLeft = this.battle[id].pokemon.filter(p => !p.fainted).length;
  }

  get over(): boolean { return this.battle.ended; }
  get winner(): SideId | null {
    return (this.battle.winner || null) as SideId | null;
  }

  view(id: SideId): View {
    const side = this.battle[id], p = side.active[0], state = side.requestState;
    const req = side.activeRequest as { active?: { moves: { id: string; pp?: number; disabled?: boolean | string }[]; trapped?: boolean; canMegaEvo?: boolean }[] } | null;
    const active = state === 'move' ? req?.active?.[0] : undefined;
    return {
      active: this.mons.get(p)!, hp: p.hp, maxHp: p.maxhp, status: p.status as StatusId,
      moves: (active?.moves ?? []).map(m => ({ id: m.id, pp: m.pp ?? 1, disabled: !!m.disabled })),
      switches: side.pokemon.filter(x => x !== p && x.hp > 0).map(x => this.mons.get(x)!.uid),
      forced: state === 'switch', trapped: !!active?.trapped || !!p.trapped,
      locked: active ? (p.getLockedMove() as string | null) || null : null, waiting: !state || side.isChoiceDone(),
      mega: active?.canMegaEvo && p.canMegaEvo ? dex.species.get(p.canMegaEvo as string).id : null,
    };
  }

  /** Renvoie faux si le choix est refuse (attaque bloquee, Pokemon piege...). */
  choose(id: SideId, c: Choice | 'default'): boolean {
    const side = this.battle[id];
    if (c === 'default') return this.battle.choose(id, 'default');
    if ('move' in c) return this.battle.choose(id, `move ${c.move}${c.mega ? ' mega' : ''}`);
    const at = side.pokemon.findIndex(p => this.mons.get(p)?.uid === c.switch);
    return at >= 0 && this.battle.choose(id, `switch ${at + 1}`);
  }

  /** Tour consacre a autre chose qu'une attaque : objet, Ball ratee, fuite ratee. */
  pass(id: SideId): void { (this.battle[id].choice.actions as { choice: string }[]).push({ choice: 'pass' }); }
  /** Meme chose quand l'autre camp a deja choisi : le tour se joue. */
  passLast(id: SideId): void { this.pass(id); if (this.battle.allChoicesDone()) this.battle.commitChoices(); }

  private pokemon(mon: Mon): Pokemon {
    for (const [p, m] of this.mons) if (m === mon) return p;
    throw new Error('Pokémon absent du combat');
  }
  /** Le Pokemon est-il sur le terrain ? */
  isActive(mon: Mon): boolean { return this.pokemon(mon).isActive; }
  isConfused(mon: Mon): boolean { return !!this.pokemon(mon).volatiles.confusion; }
  isFocused(mon: Mon): boolean { return !!this.pokemon(mon).volatiles.focusenergy; }
  /** Hors d'atteinte (Vol, Tunnel...). */
  isHidden(id: SideId): boolean { const v = this.battle[id].active[0].volatiles; return ['fly', 'dig', 'dive', 'bounce', 'shadowforce', 'skydrop'].some(m => m in v); }
  speed(id: SideId): number { return this.battle[id].active[0].getStat('spe', false, true); }
  /** Types du moment : une Mega-Evolution peut les changer. */
  types(id: SideId): string[] { return this.battle[id].active[0].types; }
  ability(id: SideId): string { return this.battle[id].active[0].ability; }

  /** Applique au combat un changement venu de l'exterieur : soin, rappel, PP, attaque apprise, niveau. */
  sync(mon: Mon): void {
    const p = this.pokemon(mon);
    if (p.level !== mon.level) {
      (p as { level: number }).level = p.set.level = mon.level;
      p.set.evs = { ...mon.evs };
      const stats = this.battle.spreadModify(p.baseSpecies.baseStats, p.set);
      p.baseStoredStats = stats;
      if (!p.transformed) for (const k of ['atk', 'def', 'spa', 'spd', 'spe'] as const) p.storedStats[k] = stats[k];
      p.baseMaxhp = p.maxhp = maxHp(mon);
      p.details = p.getUpdatedDetails();
    }
    if (p.fainted && mon.hp > 0) {
      p.fainted = p.faintQueued = p.subFainted = false;
      p.side.pokemonLeft++;
    }
    p.hp = mon.hp;
    if (!mon.status && p.status) { p.status = '' as never; p.statusState = this.battle.initEffectState({}); }
    const slots = (list: typeof p.moveSlots) => mon.moves.forEach((m, i) => {
      const move = dex.moves.get(m.id);
      if (list[i]?.id === move.id) list[i].pp = m.pp;
      else list[i] = { move: move.name, id: move.id, pp: m.pp, maxpp: move.pp, target: move.target, disabled: false, disabledSource: '', used: false };
    });
    slots(p.baseMoveSlots);
    if (!p.transformed && p.moveSlots !== p.baseMoveSlots) slots(p.moveSlots);
    p.set.moves = mon.moves.map(m => m.id);
    // Le simulateur a deja prepare la demande du tour suivant, avec les anciennes attaques : on la refait.
    const req = p.side.activeRequest as { active?: unknown[] } | null;
    if (p.isActive && p.side.requestState === 'move' && req?.active) req.active[p.position] = p.getMoveRequestData();
  }
  /** PV et statut du moment, sans toucher au Pokemon : l'equipe d'un duel n'est jamais reecrite. */
  live(mon: Mon): { hp: number; status: StatusId } { const p = this.pokemon(mon); return { hp: p.hp, status: (p.hp ? p.status === 'tox' ? 'psn' : p.status : '') as StatusId }; }
  calm(mon: Mon): void { this.pokemon(mon).removeVolatile('confusion'); }
  /** Objets X et Muscle + : renvoie faux si sans effet. */
  raise(id: SideId, stat: keyof Stats | 'accuracy' | 'focus'): boolean {
    const p = this.battle[id].active[0];
    if (stat === 'focus') return !!p.addVolatile('focusenergy');
    if (p.boosts[stat as 'atk'] >= 6) return false;
    this.battle.boost({ [stat]: 1 }, p, p, null);
    return true;
  }

  /** Resume de l'etat : deux joueurs synchronises obtiennent le meme. */
  fingerprint(): string {
    return (['p1', 'p2'] as const).map(id => this.battle[id].pokemon.map(p => `${p.name}:${p.hp}${p.status}`).join()).join('|') + `|${this.battle.turn}`;
  }
  get turn(): number { return this.battle.turn; }

  /** Nouvelles lignes du journal, telles que `viewer` a le droit de les voir. */
  drainLog(viewer: SideId): string[] { return this.drainLines(viewer).map(l => l.line); }

  /** Comme `drainLog`, avec le vrai Pokemon des lignes ecrites sous une Illusion. */
  drainLines(viewer: SideId): LogLine[] {
    const log = this.battle.log, out: LogLine[] = [];
    while (this.read < log.length) {
      const at = this.read, line = log[this.read++];
      let shown = line;
      if (line.startsWith('|split|')) {
        shown = log[this.read + (line.endsWith(viewer) ? 0 : 1)];
        this.read += 2;
      }
      out.push({ line: shown, ...this.real.has(at) ? { real: this.real.get(at) } : {} });
    }
    return out.filter(({ line: l }) => l && l !== '|' && !l.startsWith('|t:|'));
  }

  /** Reporte PV, statuts et PP dans l'equipe d'origine. */
  writeBack(id: SideId, keepStolen = false): void {
    for (const p of this.battle[id].pokemon) {
      const m = this.mons.get(p)!;
      m.hp = p.hp;
      m.status = p.hp ? (p.status === 'tox' ? 'psn' : p.status) as StatusId : '';
      p.baseMoveSlots.forEach((slot, k) => { if (m.moves[k]?.id === slot.id) m.moves[k].pp = slot.pp; });
      // Objet consomme : perdu. Objet vole a un sauvage : garde. Retire ou echange de force : rendu apres le combat.
      if (m.item && !p.item && p.lastItem === m.item) delete m.item;
      else if (!m.item && p.item && keepStolen) m.item = p.item;
    }
  }
}

/** Les Pokemon en forme d'abord : le premier ouvre le combat. */
const order = (team: Mon[]) => [...team.filter(m => m.hp > 0), ...team.filter(m => m.hp <= 0)];

/** IA de base : attaque la plus rentable, remplacement au meilleur profil de types. */
export function pickChoice(engine: BattleEngine, id: SideId, team: Mon[]): Choice {
  const v = engine.view(id);
  const foeTypes = engine.types(id === 'p1' ? 'p2' : 'p1');
  const score = (user: Mon, moveId: string) => {
    const m = dex.moves.get(moveId), s = dex.species.get(user.species);
    if (m.category === 'Status' || !dex.getImmunity(m.type, foeTypes)) return m.category === 'Status' ? 20 : 0;
    const acc = m.accuracy === true ? 1 : m.accuracy / 100;
    const atk = m.category === 'Physical' ? s.baseStats.atk : s.baseStats.spa;
    return (m.basePower || 60) * acc * (s.types.includes(m.type) ? 1.5 : 1) * 2 ** dex.getEffectiveness(m.type, foeTypes) * atk / 100;
  };
  if (v.forced) {
    const bench = v.switches.map(uid => team.find(m => m.uid === uid)!);
    const best = (m: Mon) => Math.max(...m.moves.map(x => score(m, x.id)));
    return { switch: bench.sort((a, b) => best(b) - best(a))[0].uid };
  }
  const usable = v.moves.filter(m => !m.disabled && m.pp > 0).sort((a, b) => score(v.active, b.id) - score(v.active, a.id));
  return { move: usable[0]?.id ?? v.moves[0].id, ...v.mega && { mega: true } };
}
