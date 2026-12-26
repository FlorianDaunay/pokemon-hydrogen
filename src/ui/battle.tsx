/** Ecran de combat : rejoue les evenements d'une session, puis propose les actions. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Ev, Look, Who } from '../battle/log.ts';
import { ITEMS, type Action, type BattleSession } from '../battle/session.ts';
import type { Game } from '../game/game.ts';
import { expRatio } from '../game/growth.ts';
import { pocket, type Pocket } from '../game/bag.ts';
import { dex, speciesNum } from '../game/mons.ts';
import type { Mon, StatusId } from '../game/types.ts';
import type { Pack } from '../world/assets.ts';
import { Learn, openPocket, Pockets } from './bag.tsx';
import { Fx } from './fx.ts';
import { music } from './kit.tsx';
import { Caught } from './caught.tsx';
import { Icon, ItemIcon, MonIcon, Sex, Status, TYPE_COLORS, Types } from './icons.tsx';
import { HpBar } from './mon.tsx';
import { itemDescription, itemName, monImage, monName, moveDescription, moveName, speciesName } from './names.ts';
import { MonRow, MoveCard, moveStyle } from './party.tsx';
import { VersusScreen } from './versus.tsx';
import type { Versus } from '../game/game.ts';

/** Ce que le joueur sait d'un Pokemon adverse deja vu. */
interface Seen { species: string; name: string; hp: number; max: number; status: StatusId }
interface Shown { look: Look; hp: number; max: number; status: StatusId; exp: number; gone: boolean }
type Panel = 'play' | 'wait' | 'main' | 'moves' | 'bag' | 'party' | 'forfeit';
/** Sous-menus que l'arrivee d'un message de l'autre joueur ne doit pas refermer. */
const OPEN: Panel[] = ['moves', 'bag', 'party', 'forfeit'];

/** Biome -> decor et plateforme. */
const ARENAS: Record<string, [string, string]> = {
  prairie: ['prairie', 'herbe'], automne: ['foret', 'herbe'], calcaire: ['prairie', 'terre'], marais: ['foret', 'marais'], gorge: ['montagne', 'terre'], dorsale: ['montagne', 'roche'],
  sylve: ['foret', 'herbe'], cerisaie: ['prairie', 'herbe'], lueur: ['foret', 'marais'], salar: ['montagne', 'sable'], jungle: ['foret', 'herbe'], mangrove: ['foret', 'marais'], savane: ['prairie', 'terre'], bambous: ['foret', 'herbe'],
  ville: ['ville', 'uni'], interieur: ['salle', 'uni'], souterrain: ['grotte', 'grotte'], 'arene-vol-roche': ['montagne', 'roche'], 'arene-poison-eau': ['mer', 'marais'], 'arene-sol-plante': ['foret', 'terre'], 'arene-spectre-tenebres': ['grotte', 'uni'],
  'arene-normal-combat': ['salle', 'uni'], 'arene-feu-electrik': ['montagne', 'roche'], 'arene-acier-psy': ['ville', 'uni'], 'arene-glace-dragon': ['neige', 'glace'],
  cristal: ['grotte', 'glace'], canyon: ['montagne', 'sable'], volcan: ['montagne', 'roche'], neige: ['neige', 'neige'], duel: ['salle', 'uni'], mer: ['mer', 'eau'], fonds: ['mer', 'eau'], egouts: ['grotte', 'uni'],
  recif: ['mer', 'sable'], varech: ['mer', 'marais'], abysses: ['grotte', 'eau'], fumeurs: ['grotte', 'roche'], glaces: ['neige', 'glace'], geode: ['grotte', 'glace'], vase: ['foret', 'marais'],
  'temple-argent': ['mer', 'eau'], 'temple-abysses': ['grotte', 'eau'],
  glaciere: ['grotte', 'neige'], mine: ['grotte', 'terre'], magma: ['grotte', 'roche'], racines: ['foret', 'herbe'], bunker: ['salle', 'uni'],
};
const BALLS: Record<string, string> = { greatball: '#3f68c8', ultraball: '#3a3a3a', masterball: '#7a3aa8', netball: '#2f8f9f', diveball: '#4f9fd8', nestball: '#5f9f3f', repeatball: '#c8601c', timerball: '#8a8a8a', luxuryball: '#222', premierball: '#f0f0f0', duskball: '#2f5f3f', healball: '#e07aa0', quickball: '#3f8fd8' };

export function BattleView({ game, session, pack }: { game: Game; session: BattleSession; pack: Pack }) {
  const root = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), ball = useRef<HTMLDivElement>(null), layer = useRef<HTMLCanvasElement>(null);
  const sprites = { me: useRef<HTMLSpanElement>(null), foe: useRef<HTMLSpanElement>(null) };
  const [shown, setShown] = useState<Partial<Record<Who, Shown>>>({});
  const [text, setText] = useState(''), [panel, setPanel] = useState<Panel>('play'), [error, setError] = useState('');
  const [learning, setLearning] = useState<{ mon: Mon; move: string; done: (n: number | null) => void } | null>(null);
  const [seen, setSeen] = useState<Record<string, Seen>>({});
  const [caught, setCaught] = useState<{ mon: Mon; done: () => void } | null>(null);
  const [scale, setScale] = useState(3), [roomy, setRoomy] = useState(false), [mega, setMega] = useState(false);
  const hurry = useRef<() => void>(() => {});
  const [versus, setVersus] = useState<{ vs: Versus; done: () => void } | null>(null);
  // Especes deja attrapees au debut du combat : la capture en cours ne doit pas se voir avant la fin des secousses.
  const [owned] = useState(() => new Set(Object.keys(game.save.dex).filter(id => game.save.dex[id] === 2)));

  useEffect(() => {
    let alive = true, wake = () => {};
    const wait = (ms: number) => new Promise<void>(ok => {
      const end = () => { clearTimeout(id); hurried.current = () => fx.hurry(); ok(); }, id = setTimeout(end, ms);
      hurried.current = () => { fx.hurry(); end(); };
    });
    const frame = () => new Promise(requestAnimationFrame);
    const anim = async (el: HTMLElement | null, keys: Keyframe[], ms: number, more: KeyframeAnimationOptions = {}) => {
      if (el && alive) await el.animate(keys, { duration: ms, easing: 'ease-out', ...more }).finished.catch(() => undefined);
    };
    /** Centre d'un element dans les coordonnees de la scene (256 x 144). */
    const spot = (el: Element | null | undefined, fallback: { x: number; y: number }) => {
      const st = stage.current?.getBoundingClientRect(), r = el?.getBoundingClientRect();
      if (!st || !r || !r.width) return fallback;
      return { x: (r.left + r.width / 2 - st.left) / st.width * 256, y: (r.top + r.height * 0.55 - st.top) / st.height * 144 };
    };
    const fx = new Fx(layer.current!, who => spot(sprites[who].current, who === 'me' ? { x: 64, y: 100 } : { x: 190, y: 52 }),
      (ms, px) => { stage.current?.animate([0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ transform: `translate(${i % 2 ? px : -px}px, ${i % 3 - 1}px)` })), { duration: ms }); });
    if (import.meta.env.DEV) (window as unknown as { fx: Fx }).fx = fx;
    const hurried = hurry;
    const change = (who: Who, f: (s: Shown) => Shown) => setShown(all => all[who] ? { ...all, [who]: f(all[who]!) } : all);
    const mine = (uid: string) => session.team.find(m => m.uid === uid);
    let activeUid = '', foeUid = '';
    // Espece affichee de chaque cote, pour les cris : `shown` reste fige au premier rendu dans cet effet.
    const out: Partial<Record<Who, string>> = {};
    const note = (f: (s: Seen) => Partial<Seen>, uid = foeUid) => setSeen(all => all[uid] ? { ...all, [uid]: { ...all[uid], ...f(all[uid]) } } : all);

    const play = async (e: Ev): Promise<void> => {
      switch (e.t) {
        case 'text': setText(e.text); await wait(650 + e.text.length * 16); break;
        case 'in': {
          const m = e.who === 'me' ? mine(e.look.uid) : undefined;
          out[e.who] = e.look.species;
          if (e.who === 'me') activeUid = e.look.uid;
          else {
            foeUid = e.look.uid;
            setSeen(all => ({ ...all, [e.look.uid]: { ...e.max < 0 ? all[e.look.uid] ?? { hp: 1, max: 1, status: '' } : { hp: e.hp, max: e.max, status: e.status }, species: e.look.species, name: e.look.name } }));
          }
          setShown(all => ({ ...all, [e.who]: { look: e.look, hp: e.max < 0 ? all[e.who]?.hp ?? 1 : e.hp, max: e.max < 0 ? all[e.who]?.max ?? 1 : e.max, status: e.max < 0 ? all[e.who]?.status ?? '' : e.status, exp: m ? expRatio(m) : 0, gone: false } }));
          await frame();
          await anim(sprites[e.who].current, [{ transform: 'scale(.1)', filter: 'brightness(4)' }, { transform: 'scale(1)', filter: 'brightness(1)' }], 320);
          // Deuxieme pose des planches de 4e generation, avec le cri.
          music.cry(speciesNum(e.look.species));
          sprites[e.who].current?.classList.add('cry');
          await wait(260);
          sprites[e.who].current?.classList.remove('cry');
          break;
        }
        case 'look': {
          out[e.who] = e.species;
          const turn = () => change(e.who, s => ({ ...s, look: { ...s.look, species: e.species, name: e.mega ?? s.look.name } }));
          if (!e.mega) { turn(); await wait(300); break; }
          const el = sprites[e.who].current;
          await anim(el, [{ filter: 'none' }, { filter: 'brightness(1.6) drop-shadow(0 0 8px #ff8ad8)' }, { filter: 'brightness(8) drop-shadow(0 0 18px #8ad8ff)', transform: 'scale(1.08)' }], 620, { fill: 'forwards' });
          turn();
          if (e.who === 'foe') note(() => ({ name: e.mega! }));
          await frame();
          for (const a of el?.getAnimations() ?? []) a.cancel();
          await anim(el, [{ filter: 'brightness(8) drop-shadow(0 0 18px #ffe27a)', transform: 'scale(1.12)' }, { filter: 'none', transform: 'none' }], 620);
          break;
        }
        case 'cured': if (e.who === 'foe') setSeen(all => Object.fromEntries(Object.entries(all).map(([uid, s]) => [uid, !e.uid || e.uid === uid ? { ...s, status: '' } : s]))); break;
        case 'boost': music.effect(e.up ? 'statUp' : 'statDown'); await fx.stat(e.who, e.up); break;
        case 'hp': if (e.max < 0 && e.status) { music.effect('status'); await fx.status(e.who, e.status); }
          if (e.who === 'foe') note(() => e.max < 0 ? { status: e.status } : { hp: e.hp, max: e.max, status: e.status }); change(e.who, s => e.max < 0 ? { ...s, status: e.status } : { ...s, hp: e.hp, max: e.max, status: e.status }); if (e.max >= 0) await wait(520); break;
        case 'attack': {
          const m = dex.moves.get(e.move), dir = e.who === 'me' ? 1 : -1, other = e.who === 'me' ? 'foe' : 'me', color = TYPE_COLORS[m.type] ?? '#888';
          music.move(m.num, m.type);
          if (m.category === 'Physical' && m.flags.contact) await anim(sprites[e.who].current, [{ transform: 'none' }, { transform: `translate(${14 * dir}%, ${-7 * dir}%)` }, { transform: 'none' }], 260);
          else await anim(sprites[e.who].current, [{ filter: 'none' }, { filter: `drop-shadow(0 0 10px ${color}) brightness(1.5)` }, { filter: 'none' }], 240);
          await fx.move(m.id, e.who, other);
          break;
        }
        case 'hit': music.effect(e.eff === 1 ? 'hitStrong' : e.eff === -1 ? 'hitWeak' : 'hit'); await anim(sprites[e.who].current, [{ opacity: 1 }, { opacity: 0 }, { opacity: 1 }], 110, { iterations: 3, easing: 'steps(2)' }); break;
        case 'faint':
          if (out[e.who]) music.cry(speciesNum(out[e.who]!), 0.8);
          await wait(350);
          music.effect('faint');
          await anim(sprites[e.who].current, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(45%)', opacity: 0 }], 420);
          change(e.who, s => ({ ...s, gone: true, hp: 0 }));
          if (e.who === 'foe') note(() => ({ hp: 0, status: '' }));
          if (e.who === 'foe' && session.outcome === 'win' && !session.events.some(x => x.t === 'in' && x.who === 'foe')) game.victory();
          break;
        case 'ball': {
          const b = ball.current, foe = sprites.foe.current;
          if (!b || !foe) break;
          b.style.setProperty('--ball', BALLS[e.ball] ?? '#d83a30');
          b.hidden = false; b.classList.remove('shut');
          music.effect('throw');
          await anim(b, [{ left: '18%', bottom: '10%', transform: 'rotate(0)' }, { left: '48%', bottom: '88%', offset: 0.5 }, { left: '74%', bottom: '55%', transform: 'rotate(1080deg)' }], 620, { easing: 'linear' });
          // La Ball s'ouvre, une lumiere aspire le Pokemon, elle se referme et tombe.
          const at = spot(b, { x: 190, y: 60 });
          music.effect('open');
          fx.open(at);
          b.classList.add('open');
          fx.absorb(spot(foe, { x: 190, y: 52 }), at);
          music.effect('absorb');
          await anim(foe, [{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(.05) translateY(-60%)', filter: 'brightness(5) sepia(1) hue-rotate(-40deg) saturate(6)' }], 300);
          foe.style.visibility = 'hidden';
          b.classList.remove('open');
          await anim(b, [{ bottom: '55%' }, { bottom: '47%' }, { bottom: '51%' }, { bottom: '47%' }], 420, { easing: 'ease-in' });
          b.style.bottom = '47%';
          for (let i = 0; i < e.shakes; i++) {
            await wait(420);
            music.effect('shake');
            await anim(b, [{ transform: 'rotate(0)' }, { transform: 'rotate(-24deg) translateX(-8%)' }, { transform: 'rotate(18deg) translateX(6%)' }, { transform: 'rotate(0)' }], 380);
          }
          await wait(420);
          if (e.caught) {
            music.effect('click');
            b.classList.add('shut');
            fx.stars(spot(b, at));
            await wait(500);
            game.victory(); game.jingle('caught'); await wait(400); break;
          }
          music.effect('open');
          fx.open(spot(b, at));
          b.hidden = true; b.style.bottom = '';
          foe.style.visibility = '';
          await anim(foe, [{ transform: 'scale(.1)', filter: 'brightness(4)' }, { transform: 'scale(1)', filter: 'brightness(1)' }], 260);
          if (out.foe) music.cry(speciesNum(out.foe));
          break;
        }
        case 'exp': if (e.uid === activeUid) { change('me', s => ({ ...s, exp: e.to })); await wait(620); if (e.to === 1) change('me', s => ({ ...s, exp: 0 })); } break;
        case 'level': game.jingle('level'); if (e.uid === activeUid) change('me', s => ({ ...s, hp: e.hp, max: e.max, look: { ...s.look, level: e.level } })); break;
        case 'learn': {
          const m = mine(e.uid);
          if (!m || m.moves.some(x => x.id === e.move)) break;
          const n = await new Promise<number | null>(done => setLearning({ mon: m, move: e.move, done }));
          setLearning(null);
          session.learned(e.uid, e.move, n);
          setText(n === null ? `${monName(m)} renonce à apprendre ${moveName(e.move)}.` : `${monName(m)} apprend ${moveName(e.move)} !`);
          await wait(1100);
          break;
        }
        case 'end':
          // Fiche du Pokemon attrape, et son surnom.
          if (session.caught) { const mon = session.caught; await new Promise<void>(done => setCaught({ mon, done })); setCaught(null); }
          break;
      }
    };

    void (async () => {
      // Grand dresseur : l'ecran « VS » passe avant les premiers messages. Un clic ou une touche l'abrege.
      const vs = game.versus();
      if (vs) {
        await new Promise<void>(done => { setVersus({ vs, done }); hurried.current = done; });
        hurried.current = () => {};
        if (alive) setVersus(null);
      }
      while (alive) {
        const e = session.events.shift();
        if (e) { setPanel('play'); await play(e); if (e.t === 'end') { if (alive) game.endBattle(); return; } continue; }
        const v = session.view;
        // Attaque imposee : le tour s'enchaine sans rien demander.
        if (session.asking && v.locked) { session.act({ move: v.moves[0].id }); continue; }
        if (session.asking) { setText(v.forced ? 'Quel Pokémon envoyer ?' : `Que doit faire ${monName(v.active)} ?`); setPanel(p => v.forced && p !== 'forfeit' ? 'party' : OPEN.includes(p) ? p : 'main'); }
        else { setText(`En attente de ${session.foeName ?? "l'adversaire"}...`); setPanel(p => p === 'forfeit' ? p : 'wait'); }
        await new Promise<void>(ok => { wake = ok; });
      }
    })();
    session.onChange = () => wake();
    const size = () => {
      const el = stage.current?.parentElement;
      if (!el) return;
      const dpr = devicePixelRatio || 1;
      // Pixels entiers, sauf s'ils laissaient trop de vide sur un petit ecran.
      const fit = Math.min(el.clientWidth / 256, el.clientHeight / 144), whole = Math.max(1, Math.floor(fit * dpr)) / dpr, s = whole < fit * 0.9 ? fit : whole;
      setScale(s);
      // Assez de ciel au-dessus du decor pour y poser l'equipe adverse.
      setRoomy(el.clientHeight - 144 * s >= 125);
    };
    const watch = new ResizeObserver(size);
    if (stage.current?.parentElement) watch.observe(stage.current.parentElement);
    size();
    return () => { alive = false; wake(); hurry.current(); fx.stop(); session.onChange = () => {}; watch.disconnect(); };
  }, [session]);

  const act = (a: Action) => {
    const refused = session.act(a);
    setError(refused ?? '');
    if (!refused) { setPanel('play'); setMega(false); }
  };
  const back = () => { setError(''); if (!session.view.forced) setPanel('main'); };

  // Clavier : fleches pour se deplacer entre les boutons, Echap pour revenir.
  useEffect(() => { root.current?.querySelector<HTMLButtonElement>('.actions button:not(:disabled)')?.focus(); }, [panel, learning]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (['Enter', 'Space', 'KeyE'].includes(e.code) && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault(); hurry.current();
        // Un clic sur le texte a pu retirer la selection : la touche la rend au premier choix.
        if (panel === 'main') root.current?.querySelector<HTMLButtonElement>('.actions button:not(:disabled)')?.click();
        return;
      }
      if (e.key === 'Escape' && panel === 'forfeit') { e.stopPropagation(); setPanel(session.asking ? session.view.forced ? 'party' : 'main' : 'wait'); return; }
      if (e.key === 'Escape' && (panel === 'moves' || panel === 'bag' || panel === 'party')) { e.stopPropagation(); back(); return; }
      const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
      const from = document.activeElement;
      if (!d || !(from instanceof HTMLButtonElement) || !root.current?.contains(from)) return;
      e.preventDefault();
      const a = from.getBoundingClientRect();
      let best: HTMLButtonElement | null = null, score = Infinity;
      for (const b of root.current.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')) {
        if (b === from) continue;
        const r = b.getBoundingClientRect(), dx = r.x + r.width / 2 - a.x - a.width / 2, dy = r.y + r.height / 2 - a.y - a.height / 2, ahead = dx * d[0] + dy * d[1], side = Math.abs(dx * d[1]) + Math.abs(dy * d[0]);
        if (ahead > 4 && ahead + side * 2 < score) { score = ahead + side * 2; best = b; }
      }
      best?.focus();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [panel]);

  const [bg, floor] = ARENAS[game.arena.biome] ?? ARENAS.prairie, hour = game.arena.hour, slot = hour >= 19 || hour < 5 ? 2 : hour >= 16.5 || hour < 7 ? 1 : 0;
  const image = (name: string) => `url(${pack.url(`arene/${name}-${slot}.png`)})`;
  const sprite = (who: Who) => {
    const s = shown[who];
    if (!s) return null;
    const { url, size, poses, pad } = monImage(pack, s.look, who === 'me' ? 'back' : 'front');
    return <span class={`sprite fighter ${who}`} ref={sprites[who]} style={{
      width: `${size * scale}px`, height: `${size * scale}px`, backgroundImage: `url(${url})`, backgroundSize: `${size * scale * poses}px ${size * scale}px`,
      marginBottom: `${-pad * scale}px`, visibility: s.gone ? 'hidden' : undefined, '--pose': `${-size * scale}px`,
    }} />;
  };
  const v = session.outcome ? null : session.view;

  return <div class="battle" ref={root} onClick={e => { if (!(e.target as HTMLElement).closest('button')) hurry.current(); }}>
    <div class="view" style={{ backgroundImage: image(`fond-${bg}`) }}>
      <div class="stage" data-roomy={roomy} ref={stage} style={{ width: `${256 * scale}px`, height: `${144 * scale}px` }}>
        <i class="floor foe" style={{ backgroundImage: image(`sol-${floor}`) }} /><i class="floor me" style={{ backgroundImage: image(`sol-${floor}`) }} />
        {sprite('foe')}{sprite('me')}
        <canvas class="fx" ref={layer} width={Math.round(256 * scale * (devicePixelRatio || 1))} height={Math.round(144 * scale * (devicePixelRatio || 1))} /><div class="ball" ref={ball} hidden />
        {(['foe', 'me'] as const).map(who => shown[who] && <Plate key={who} who={who} s={shown[who]!} caught={session.kind === 'wild' && who === 'foe' && owned.has(shown.foe!.look.species)} />)}
        {session.kind !== 'wild' && shown.foe && <Squad pack={pack} name={session.foeName ?? ''} count={session.foes.length} seen={seen} now={shown.foe.look.uid} />}
      </div>
    </div>
    {versus && <VersusScreen vs={versus.vs} onDone={versus.done} />}
    {caught && <div class="catch" role="dialog" aria-label="Pokémon attrapé"><Caught pack={pack} mon={caught.mon} onDone={caught.done} /></div>}
    <div class="console">
      <p class="say" role="status">{error || text}</p>
      {learning ? <div class="actions"><Learn mon={learning.mon} move={learning.move} onChoose={learning.done} /></div>
        : v && panel !== 'play' && <div class={`actions ${panel}`}>
          {panel === 'main' && <>
            <button class="fight" onClick={() => { setError(''); setPanel('moves'); }}><Icon name="sword" size={30} />Attaque</button>
            <button class="sack" disabled={session.kind === 'player'} onClick={() => { setError(''); setPanel('bag'); }}><Icon name="bag" size={26} />Sac</button>
            <button class="team" onClick={() => { setError(''); setPanel('party'); }}><Icon name="ball" size={26} />Pokémon</button>
            {session.kind === 'player' ? <button class="flee" onClick={() => { setError(''); setPanel('forfeit'); }}><Icon name="flag" size={26} />Abandonner</button>
              : <button class="flee" disabled={session.kind === 'trainer'} onClick={() => act({ run: true })}><Icon name="run" size={26} />Fuite</button>}
          </>}
          {panel === 'moves' && <>{v.moves.map(m => <button key={m.id} class="move movecard" style={moveStyle(m.id)} disabled={m.disabled || m.pp <= 0} title={moveDescription(m.id)} onClick={() => act({ move: m.id, ...mega && session.mega && { mega: true } })}><MoveCard move={m.id} pp={m.pp} /></button>)}{session.mega && <button class="megabtn" aria-pressed={mega} onClick={() => setMega(!mega)}><Icon name="mega" size={22} />{mega ? `${speciesName(session.mega)} : choisis une attaque` : 'Méga-Évolution'}</button>}<button class="quiet" onClick={back}><Icon name="back" size={18} />Retour</button></>}
          {panel === 'party' && <>{session.team.map(m => <button key={m.uid} class="pickmon" disabled={!v.switches.includes(m.uid)} onClick={() => act({ switch: m.uid })}><MonRow pack={pack} mon={session.live(m)} /></button>)}
            {!v.forced && <button class="quiet" onClick={back}><Icon name="back" size={18} />Retour</button>}</>}
          {panel === 'bag' && <BattleBag game={game} session={session} pack={pack} onUse={act} onBack={back} />}
          {panel === 'wait' && session.kind === 'player' && <button class="quiet giveup" onClick={() => setPanel('forfeit')}><Icon name="flag" size={18} />Abandonner le duel</button>}
          {panel === 'forfeit' && <><p class="sure">Abandonner le duel ? {session.foeName} gagne, et le combat s’arrête tout de suite.</p>
            <button class="primary" onClick={() => setPanel(session.asking ? session.view.forced ? 'party' : 'main' : 'wait')}><Icon name="back" size={20} />Non, je continue</button>
            <button class="danger" onClick={() => session.forfeit()}><Icon name="flag" size={20} />Oui, j’abandonne</button></>}
        </div>}
    </div>
  </div>;
}

/** Equipe adverse : ceux deja vus avec leurs PV et leur statut, une Ball fermee pour les autres. */
function Squad({ pack, name, count, seen, now }: { pack: Pack; name: string; count: number; seen: Record<string, Seen>; now: string }) {
  const known = Object.entries(seen), up = count - known.filter(([, s]) => s.hp <= 0).length;
  return <div class="squad" role="group" aria-label={`Équipe de ${name} : ${up} sur ${count} en état de se battre`}><span class="left"><Icon name="ball" size={16} />{up}/{count}</span>
    {known.map(([uid, s]) => <span key={uid} class="foeslot" data-now={uid === now && s.hp > 0} data-ko={s.hp <= 0} title={s.name}><MonIcon pack={pack} species={s.species} size={36} still={s.hp <= 0} />{s.hp > 0 ? <HpBar hp={s.hp} max={s.max} /> : <b class="ko">K.O.</b>}<Status id={s.status} /></span>)}
    {Array.from({ length: Math.max(0, count - known.length) }, (_, i) => <span key={i} class="foeslot" title="Pas encore vu"><ItemIcon pack={pack} id="pokeball" size={28} /></span>)}</div>;
}

/** Cartouche de PV. L'adversaire ne montre qu'une jauge. */
function Plate({ who, s, caught }: { who: Who; s: Shown; caught: boolean }) {
  return <div class={`plate ${who}`}>
    <div><b>{s.look.name}</b><Sex of={s.look.gender} />
      {s.look.shiny && <span class="shiny" title="Chromatique">★</span>}<Types species={s.look.species} small />{caught && <span class="dot" title="Déjà attrapé" />}<span class="lv">N. {s.look.level}</span></div>
    <div class="bar"><Status id={s.status} /><HpBar hp={s.hp} max={s.max} /></div>
    {who === 'me' && <><div class="num">{s.hp} / {s.max}</div><div class="xp"><i style={{ width: `${s.exp * 100}%` }} /></div></>}
  </div>;
}

/** Dernier onglet ouvert : le sac se rouvre au meme endroit d'un tour et d'un combat a l'autre. */
let lastPocket: Pocket | null = null;
function BattleBag({ game, session, pack, onUse, onBack }: { game: Game; session: BattleSession; pack: Pack; onUse: (a: Action) => void; onBack: () => void }) {
  const [wanted, pick] = useState<Pocket | null>(lastPocket), setPocket = (p: Pocket) => { lastPocket = p; pick(p); }, [item, setItem] = useState<string | null>(null), [target, setTarget] = useState<Mon | null>(null);
  const bag = Object.entries(game.save.bag).filter(([id, n]) => { const i = ITEMS[id]; return n > 0 && i && !i.allParty && (i.ball || i.heal || i.cure || i.revive || i.pp || i.boost || i.focus); });
  const it = item ? ITEMS[item] : null;
  if (item && it && target) return <>{target.moves.map(m => <button key={m.id} class="movecard" style={moveStyle(m.id)} onClick={() => onUse({ item, target: target.uid, move: m.id })}><MoveCard move={m.id} pp={m.pp} /></button>)}<button class="quiet" onClick={() => setTarget(null)}><Icon name="back" size={18} />Retour</button></>;
  if (item && it) return <>{session.team.map(m => <button key={m.uid} class="pickmon" onClick={() => it.pp && !it.allMoves ? setTarget(m) : onUse({ item, target: m.uid })}><MonRow pack={pack} mon={m} /></button>)}<button class="quiet" onClick={() => setItem(null)}><Icon name="back" size={18} />Retour</button></>;
  const ids = bag.map(([id]) => id), now = openPocket(ids, wanted);
  return <><Pockets full={false} ids={ids} now={now} onPick={setPocket} />{!bag.length && <p>Rien d'utile dans le sac.</p>}
    {bag.filter(([id]) => pocket(id) === now).map(([id, n]) => <button key={id} class="line" title={itemDescription(id)} disabled={!!ITEMS[id].ball && session.kind !== 'wild'} onClick={() => ITEMS[id].ball || ITEMS[id].boost || ITEMS[id].focus ? onUse({ item: id }) : setItem(id)}><ItemIcon pack={pack} id={id} size={36} /><span class="grow"><b>{itemName(id)}</b></span><span class="qty">× {n}</span></button>)}
    <button class="quiet" onClick={onBack}><Icon name="back" size={18} />Retour</button></>;
}
