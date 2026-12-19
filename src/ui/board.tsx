/** Classement des joueurs : quatre lignes dans un coin de l'ecran, et une grande page. */
import { Component, type ComponentChildren } from 'preact';
import { useEffect, useMemo, useReducer, useState } from 'preact/hooks';
import { CATEGORIES, category, players, ranking, short, titles, type CategoryId, type Ranked } from '../game/board.ts';
import type { Game } from '../game/game.ts';
import { DEX_SIZE } from '../game/pokedex.ts';
import { QUEST_COUNT, type Summary } from '../game/summary.ts';
import type { Board } from '../net/stats.ts';
import type { Pack } from '../world/assets.ts';
import { Icon, MonIcon } from './icons.tsx';
import { date, Person, playTime } from './kit.tsx';
import { MonImage } from './mon.tsx';
import { speciesName } from './names.ts';

const FOLD = 'hydrogen.classement', plural = (n: number, word: string) => `${n.toLocaleString('fr-FR')} ${word}${n > 1 ? 's' : ''}`;
const nth = (n: number) => n === 1 ? '1ᵉʳ' : `${n}ᵉ`;

export const SENT = 'ton pseudo et ton apparence, ta dernière connexion, ton temps de jeu, ton équipe, tes Badges, ton Pokédex, tes quêtes, ton argent, le lieu où tu es et tes combats';

/** Un classement qui plante disparait, sans emporter le jeu. */
export class Calm extends Component<{ children: ComponentChildren; onFail?: () => void }, { off: boolean }> {
  state = { off: false };
  componentDidCatch(e: unknown): void { console.warn('Classement masqué', e); this.setState({ off: true }); this.props.onFail?.(); }
  render() { return this.state.off ? null : this.props.children; }
}

/** Tous les joueurs, moi compris avec ma partie du moment. Relu de temps en temps. */
function usePlayers(game: Game, pack: Pack, board: Board): { all: Summary[]; me: string } {
  const [n, tick] = useReducer((x: number, _: void) => x + 1, 0);
  useEffect(() => { const off = board.subscribe(() => tick()), id = setInterval(() => tick(), 15_000); return () => { off(); clearInterval(id); }; }, [board]);
  return useMemo(() => { const me = game.summary(pack.version); return { all: players(board.list, me), me: me.id }; }, [n, board]);
}
const online = (game: Game, id: string, me: string) => id === me || game.remotes.has(id);

const Live = () => <i class="live" title="En ligne" />;
const Rank = ({ n }: { n: number }) => <b class="rank" data-n={n}>{n}</b>;
const Face = ({ s, pack }: { s: Summary; pack: Pack }) => <span class="face"><Person pack={pack} look={s.look} colors={s.colors} scale={1} /></span>;
/** Badges, puis la Ligue une fois les huit obtenus : etoile pale tant qu'elle n'est pas gagnee. */
const Feats = ({ s }: { s: Summary }) => <span class="feats"><span title={`${plural(s.badges, 'Badge')} sur 8`}><Icon name="badge" size={16} />{s.badges}</span>
  {s.badges >= 8 && <span class="crown" data-ok={s.league > 0} title={s.league ? `Ligue gagnée ${s.league} fois` : 'Ligue pas encore gagnée'}><Icon name="star" size={16} />{s.league > 1 && s.league}</span>}</span>;
const Ace = ({ s, pack, size }: { s: Summary; pack: Pack; size: number }) => <span class="ace" title={s.ace ? `Ace : ${speciesName(s.ace.species)}, N. ${s.ace.level}` : undefined}>
  {s.ace && <><MonIcon pack={pack} species={s.ace.species} size={size} /><small>N. {s.ace.level}</small></>}</span>;

/** Petit classement, dans un coin de l'ecran. */
export function BoardCorner({ game, pack, board, onOpen }: { game: Game; pack: Pack; board: Board; onOpen: () => void }) {
  const { all, me } = usePlayers(game, pack, board), [folded, fold] = useState(() => { try { return localStorage.getItem(FOLD) === 'plié'; } catch { return false; } });
  if (all.length < 2) return null;
  const list = ranking(all, category('progression')), rows = short(list, me), mine = list.find(r => r.s.id === me)!;
  const toggle = (e: MouseEvent) => { (e.currentTarget as HTMLElement).blur(); fold(!folded); try { localStorage.setItem(FOLD, folded ? '' : 'plié'); } catch { /* le reglage vaut pour la session */ } };
  return <section class="corner" aria-label="Classement">
    <header><button class="open" title="Voir tout le classement" onClick={e => { e.currentTarget.blur(); onOpen(); }}><Icon name="star" size={16} />Classement{folded && <small>{nth(mine.rank)} sur {list.length}</small>}</button>
      <button class="fold" aria-expanded={!folded} aria-label={folded ? 'Déplier le classement' : 'Replier le classement'} onClick={toggle}>{folded ? '+' : '–'}</button></header>
    {!folded && <ol>{rows.map((r, i) => <li key={r.s.id} data-me={r.s.id === me} data-gap={i > 0 && r.rank > rows[i - 1].rank + 1}>
      <Rank n={r.rank} /><Face s={r.s} pack={pack} /><span class="who">{online(game, r.s.id, me) && <Live />}{r.s.name}</span><Ace s={r.s} pack={pack} size={28} /><Feats s={r.s} /></li>)}</ol>}
  </section>;
}

const SHOW: Record<CategoryId, (s: Summary) => string> = {
  progression: s => s.league ? `Ligue gagnée ${s.league} fois` : plural(s.badges, 'Badge'), pokedex: s => `${s.dex.caught} / ${DEX_SIZE}`, ace: s => s.ace ? `${speciesName(s.ace.species)} N. ${s.ace.level}` : 'Aucun',
  combats: s => plural(s.battles.won, 'victoire'), duels: s => `${s.battles.duelsWon} V · ${s.battles.duelsLost} D`, quetes: s => `${s.quests.done} / ${QUEST_COUNT}`, chromatiques: s => `${s.shinies} ★`, temps: s => playTime(s.playSeconds),
};
const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60_000); return m < 60 ? `il y a ${Math.max(1, m)} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} j`; };

/** Fiche d'un joueur : son equipe et sa place partout. */
function Profile({ s, all, pack, live, onBack }: { s: Summary; all: Summary[]; pack: Pack; live: boolean; onBack: () => void }) {
  const won = titles(all).get(s.id) ?? [], b = s.battles, fights = b.won + b.lost, cell = (k: string, v: string) => <div><dt>{k}</dt><dd>{v}</dd></div>;
  return <div class="profile">
    <button class="quiet" onClick={onBack}><Icon name="back" size={18} />Retour au classement</button>
    <header><Person pack={pack} look={s.look} colors={s.colors} scale={4} /><div class="grow"><h3>{s.name}</h3><p>{live ? <><Live />En ligne</> : `Vu ${ago(s.at)}`} · {s.place}</p>
      <div class="medals" role="img" aria-label={`${s.badges} Badge(s) sur 8`}>{Array.from({ length: 8 }, (_, i) => <span key={i} data-ok={i < s.badges}><Icon name="badge" size={22} /></span>)}{s.league > 0 && <b class="crown" data-ok>Ligue ×{s.league}</b>}</div>
      {won.length > 0 && <p class="titles">{won.map(c => <span key={c.id}>{c.title}</span>)}</p>}</div>
      {s.ace && <figure><MonImage pack={pack} mon={{ ...s.ace, gender: 'M' }} size={112} /><figcaption><b>{speciesName(s.ace.species)}</b> N. {s.ace.level}<small>Son Ace</small></figcaption></figure>}</header>
    <div class="roster">{s.party.map((m, i) => <span key={i}><MonIcon pack={pack} species={m.species} size={44} /><b>{speciesName(m.species)}{m.shiny && ' ★'}</b><small>N. {m.level}</small></span>)}</div>
    <dl>{CATEGORIES.map(c => { const { rank } = ranking(all, c).find(r => r.s.id === s.id)!; return <div key={c.id} data-first={rank === 1 && c.by(s)[0] > 0}><dt>{c.label}</dt><dd>{SHOW[c.id](s)}</dd><small>{nth(rank)} sur {all.length}</small></div>; })}
      {cell('Captures', b.caught.toLocaleString('fr-FR'))}{cell('Légendaires', String(s.legendaries))}{cell('Combats gagnés', fights ? `${Math.round(b.won / fights * 100)} %` : '—')}{cell('Aventure commencée', date(s.createdAt).split(' ')[0])}</dl>
    {b.since > 0 && <p class="hint">Combats, duels et captures comptés depuis le {date(b.since).split(' ')[0]}.</p>}</div>;
}

/** Grand classement : podium, liste, fiches. */
export function BoardPanel({ game, pack, board, onClose }: { game: Game; pack: Pack; board: Board; onClose: () => void }) {
  const { all, me } = usePlayers(game, pack, board), [cat, setCat] = useState<CategoryId>('progression'), [open, setOpen] = useState('');
  useEffect(() => { void board.refresh(60_000); }, [board]);
  const list = ranking(all, category(cat)), won = titles(all), shown = all.find(s => s.id === open), sum = (f: (s: Summary) => number) => all.reduce((n, s) => n + f(s), 0);
  const name = (s: Summary) => <>{online(game, s.id, me) && <Live />}{s.name}</>;
  const step = (r: Ranked) => { const mine = won.get(r.s.id); return <button key={r.s.id} class="step" data-n={r.rank} data-me={r.s.id === me} onClick={() => setOpen(r.s.id)}>
    <span class="stage"><Person pack={pack} look={r.s.look} colors={r.s.colors} scale={3} />{r.s.ace && <MonImage pack={pack} mon={{ ...r.s.ace, gender: 'M' }} size={84} />}</span>
    <span class="block"><Rank n={r.rank} /><b>{name(r.s)}</b><span>{SHOW[cat](r.s)}</span><small>{mine && (mine.find(t => t.id === cat) ?? mine[0]).title}</small></span></button>; };
  return <div class="modal board"><div class="window"><header><Icon name="star" /><h2>Classement</h2><button class="shut" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button></header><div class="body">
    {shown ? <Profile s={shown} all={all} pack={pack} live={online(game, shown.id, me)} onBack={() => setOpen('')} /> : <>
      <div class="cats" role="tablist">{CATEGORIES.map(x => <button key={x.id} role="tab" aria-selected={x.id === cat} onClick={() => setCat(x.id)}>{x.label}</button>)}</div>
      <div class="podium">{[list[1], list[0], list[2]].filter(Boolean).map(step)}</div>
      {list.length > 3 && <ol class="ladder">{list.slice(3).map(r => <li key={r.s.id}><button data-me={r.s.id === me} onClick={() => setOpen(r.s.id)}><Rank n={r.rank} /><Face s={r.s} pack={pack} />
        <span class="who">{name(r.s)}</span><span class="value">{SHOW[cat](r.s)}</span><Ace s={r.s} pack={pack} size={32} /><Feats s={r.s} /></button></li>)}</ol>}
      {all.length > 1 && <p class="together"><b>À nous tous :</b> {plural(sum(s => s.badges), 'Badge')}, {plural(sum(s => s.battles.caught), 'capture')}, {plural(sum(s => s.battles.won), 'victoire')}, {plural(sum(s => s.shinies), 'chromatique')} et {Math.round(sum(s => s.playSeconds) / 3600).toLocaleString('fr-FR')} h de jeu.</p>}
      <p class="hint">{board.error ? 'Classement injoignable pour l’instant. ' : all.length < 2 ? 'Personne d’autre pour l’instant. ' : ''}Mis à jour toutes les 10 minutes environ. L’Ace est le Pokémon de l’équipe aux statistiques réelles les plus hautes. À égalité, le moins de temps de jeu passe devant.</p><p class="hint">Les autres joueurs voient {SENT}.</p></>}
  </div></div></div>;
}
