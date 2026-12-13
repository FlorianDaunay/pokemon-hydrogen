/** Ecran de combat : rejoue les evenements d'une session, puis propose les actions. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Ev, Look, Who } from '../battle/log.ts';
import { ITEMS, type Action, type BattleSession } from '../battle/session.ts';
import type { Game } from '../game/game.ts';
import { expRatio } from '../game/growth.ts';
import { basePp, dex, maxHp } from '../game/mons.ts';
import type { Mon, StatusId } from '../game/types.ts';
import type { Pack } from '../world/assets.ts';
import { Learn } from './bag.tsx';
import { HpBar, MonImage } from './mon.tsx';
import { itemName, monImage, monName, moveDescription, moveName, typeName } from './names.ts';

interface Shown { look: Look; hp: number; max: number; status: StatusId; exp: number; gone: boolean }
type Panel = 'play' | 'wait' | 'main' | 'moves' | 'bag' | 'party';

/** Biome -> decor et plateforme. */
const ARENAS: Record<string, [string, string]> = {
  prairie: ['prairie', 'herbe'], automne: ['foret', 'herbe'], calcaire: ['prairie', 'terre'], marais: ['foret', 'marais'], gorge: ['montagne', 'terre'], dorsale: ['montagne', 'roche'],
  ville: ['ville', 'uni'], interieur: ['salle', 'uni'], souterrain: ['grotte', 'grotte'], 'arene-vol-roche': ['montagne', 'roche'],
  cristal: ['grotte', 'glace'], canyon: ['montagne', 'sable'], volcan: ['montagne', 'roche'], neige: ['neige', 'neige'], duel: ['salle', 'uni'], mer: ['mer', 'eau'], fonds: ['mer', 'eau'], egouts: ['grotte', 'uni'],
  recif: ['mer', 'sable'], varech: ['mer', 'marais'], abysses: ['grotte', 'eau'], fumeurs: ['grotte', 'roche'], glaces: ['neige', 'glace'], geode: ['grotte', 'glace'], vase: ['foret', 'marais'],
  glaciere: ['grotte', 'neige'], mine: ['grotte', 'terre'], magma: ['grotte', 'roche'], racines: ['foret', 'herbe'], bunker: ['salle', 'uni'],
};
export const TYPE_COLORS: Record<string, string> = {
  Normal: '#8a8a6a', Fighting: '#a83028', Flying: '#7a6cc4', Poison: '#8a3a8a', Ground: '#a07a28', Rock: '#8a7a30', Bug: '#728214', Ghost: '#5f4a82', Steel: '#6f6f92', Fire: '#c8601c', Water: '#3f68c8', Grass: '#3f8f32', Electric: '#a88400', Psychic: '#c83c6a', Ice: '#3f8f8f', Dragon: '#5a30d8', Dark: '#5a4638',
};
const STATUS: Record<string, [string, string]> = { brn: ['BRÛ', '#c8601c'], par: ['PAR', '#a88400'], slp: ['SOM', '#6f6f92'], frz: ['GEL', '#3f8f8f'], psn: ['PSN', '#8a3a8a'], tox: ['PSN', '#6a1a6a'] };
const BALLS: Record<string, string> = { greatball: '#3f68c8', ultraball: '#3a3a3a', masterball: '#7a3aa8', netball: '#2f8f9f', diveball: '#4f9fd8', nestball: '#5f9f3f', repeatball: '#c8601c', timerball: '#8a8a8a', luxuryball: '#222', premierball: '#f0f0f0', duskball: '#2f5f3f', healball: '#e07aa0', quickball: '#3f8fd8' };

export function BattleView({ game, session, pack }: { game: Game; session: BattleSession; pack: Pack }) {
  const root = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), ball = useRef<HTMLDivElement>(null), burst = useRef<HTMLDivElement>(null);
  const sprites = { me: useRef<HTMLSpanElement>(null), foe: useRef<HTMLSpanElement>(null) };
  const [shown, setShown] = useState<Partial<Record<Who, Shown>>>({});
  const [text, setText] = useState(''), [panel, setPanel] = useState<Panel>('play'), [error, setError] = useState('');
  const [learning, setLearning] = useState<{ mon: Mon; move: string; done: (n: number | null) => void } | null>(null);
  const [scale, setScale] = useState(3);
  const hurry = useRef<() => void>(() => {});

  useEffect(() => {
    let alive = true, wake = () => {};
    const wait = (ms: number) => new Promise<void>(ok => {
      const end = () => { clearTimeout(id); hurry.current = () => {}; ok(); }, id = setTimeout(end, ms);
      hurry.current = end;
    });
    const frame = () => new Promise(requestAnimationFrame);
    const anim = async (el: HTMLElement | null, keys: Keyframe[], ms: number, more: KeyframeAnimationOptions = {}) => {
      if (el && alive) await el.animate(keys, { duration: ms, easing: 'ease-out', ...more }).finished.catch(() => undefined);
    };
    const change = (who: Who, f: (s: Shown) => Shown) => setShown(all => all[who] ? { ...all, [who]: f(all[who]!) } : all);
    const mine = (uid: string) => session.team.find(m => m.uid === uid);
    let activeUid = '';

    const play = async (e: Ev): Promise<void> => {
      switch (e.t) {
        case 'text': setText(e.text); await wait(650 + e.text.length * 16); break;
        case 'in': {
          const m = e.who === 'me' ? mine(e.look.uid) : undefined;
          if (e.who === 'me') activeUid = e.look.uid;
          setShown(all => ({ ...all, [e.who]: { look: e.look, hp: e.max < 0 ? all[e.who]?.hp ?? 1 : e.hp, max: e.max < 0 ? all[e.who]?.max ?? 1 : e.max, status: e.max < 0 ? all[e.who]?.status ?? '' : e.status, exp: m ? expRatio(m) : 0, gone: false } }));
          await frame();
          await anim(sprites[e.who].current, [{ transform: 'scale(.1)', filter: 'brightness(4)' }, { transform: 'scale(1)', filter: 'brightness(1)' }], 320);
          // Deuxieme pose des planches de 4e generation.
          sprites[e.who].current?.classList.add('cry');
          await wait(260);
          sprites[e.who].current?.classList.remove('cry');
          break;
        }
        case 'look': change(e.who, s => ({ ...s, look: { ...s.look, species: e.species } })); await wait(300); break;
        case 'hp': change(e.who, s => e.max < 0 ? { ...s, status: e.status } : { ...s, hp: e.hp, max: e.max, status: e.status }); if (e.max >= 0) await wait(520); break;
        case 'attack': {
          const m = dex.moves.get(e.move), dir = e.who === 'me' ? 1 : -1, other = e.who === 'me' ? 'foe' : 'me', color = TYPE_COLORS[m.type] ?? '#888';
          const target = m.category === 'Status' && ['self', 'allySide', 'allyTeam', 'adjacentAllyOrSelf'].includes(m.target) ? e.who : other;
          if (m.category === 'Physical') await anim(sprites[e.who].current, [{ transform: 'none' }, { transform: `translate(${14 * dir}%, ${-7 * dir}%)` }, { transform: 'none' }], 260);
          else await anim(sprites[e.who].current, [{ filter: 'none' }, { filter: `drop-shadow(0 0 10px ${color}) brightness(1.5)` }, { filter: 'none' }], 320);
          const b = burst.current;
          if (b) {
            b.dataset.on = target; b.style.setProperty('--c', color);
            await anim(b, [{ opacity: 0, transform: 'translate(-50%, 50%) scale(.2)' }, { opacity: 1, transform: 'translate(-50%, 50%) scale(1)', offset: 0.6 }, { opacity: 0, transform: 'translate(-50%, 50%) scale(1.3)' }], 340);
          }
          break;
        }
        case 'hit': await anim(sprites[e.who].current, [{ opacity: 1 }, { opacity: 0 }, { opacity: 1 }], 110, { iterations: 3, easing: 'steps(2)' }); break;
        case 'faint':
          await anim(sprites[e.who].current, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(45%)', opacity: 0 }], 420);
          change(e.who, s => ({ ...s, gone: true, hp: 0 }));
          if (e.who === 'foe' && session.outcome === 'win' && !session.events.some(x => x.t === 'in' && x.who === 'foe')) game.victory();
          break;
        case 'ball': {
          const b = ball.current, foe = sprites.foe.current;
          if (!b || !foe) break;
          b.style.setProperty('--ball', BALLS[e.ball] ?? '#d83a30');
          b.hidden = false;
          await anim(b, [{ left: '18%', bottom: '10%' }, { left: '48%', bottom: '88%', offset: 0.5 }, { left: '74%', bottom: '55%' }], 620, { easing: 'linear' });
          await anim(foe, [{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(.05)', filter: 'brightness(5)' }], 260);
          foe.style.visibility = 'hidden';
          await anim(b, [{ bottom: '55%' }, { bottom: '47%' }], 240, { easing: 'ease-in' });
          b.style.bottom = '47%';
          for (let i = 0; i < e.shakes; i++) {
            await wait(380);
            await anim(b, [{ transform: 'rotate(0)' }, { transform: 'rotate(-22deg)' }, { transform: 'rotate(22deg)' }, { transform: 'rotate(0)' }], 340);
          }
          await wait(380);
          if (e.caught) { b.classList.add('shut'); game.victory(); game.jingle('caught'); await wait(400); break; }
          b.hidden = true; b.style.bottom = '';
          foe.style.visibility = '';
          await anim(foe, [{ transform: 'scale(.1)', filter: 'brightness(4)' }, { transform: 'scale(1)', filter: 'brightness(1)' }], 260);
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
        case 'end': break;
      }
    };

    void (async () => {
      while (alive) {
        const e = session.events.shift();
        if (e) { setPanel('play'); await play(e); if (e.t === 'end') { if (alive) game.endBattle(); return; } continue; }
        const v = session.view;
        // Attaque imposee : le tour s'enchaine sans rien demander.
        if (session.asking && v.locked) { session.act({ move: v.moves[0].id }); continue; }
        if (session.asking) { setText(v.forced ? 'Quel Pokémon envoyer ?' : `Que doit faire ${monName(v.active)} ?`); setPanel(v.forced ? 'party' : 'main'); }
        else { setText(`En attente de ${session.foeName ?? "l'adversaire"}...`); setPanel('wait'); }
        await new Promise<void>(ok => { wake = ok; });
      }
    })();
    session.onChange = () => wake();
    const size = () => {
      const el = stage.current?.parentElement;
      if (!el) return;
      const dpr = devicePixelRatio || 1;
      setScale(Math.max(1, Math.floor(Math.min(el.clientWidth / 256, el.clientHeight / 144) * dpr)) / dpr);
    };
    const watch = new ResizeObserver(size);
    if (stage.current?.parentElement) watch.observe(stage.current.parentElement);
    size();
    return () => { alive = false; wake(); hurry.current(); session.onChange = () => {}; watch.disconnect(); };
  }, [session]);

  const act = (a: Action) => {
    const refused = session.act(a);
    setError(refused ?? '');
    if (!refused) setPanel('play');
  };
  const back = () => { setError(''); if (!session.view.forced) setPanel('main'); };

  // Clavier : fleches pour se deplacer entre les boutons, Echap pour revenir.
  useEffect(() => { root.current?.querySelector<HTMLButtonElement>('.actions button:not(:disabled)')?.focus(); }, [panel, learning]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (['Enter', 'Space', 'KeyE'].includes(e.code) && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); hurry.current(); return; }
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
    const { url, num, pad } = monImage(pack, s.look, who === 'me' ? 'back' : 'front'), size = num <= 493 ? 80 : 96;
    return <span class={`sprite fighter ${who}`} ref={sprites[who]} style={{
      width: `${size * scale}px`, height: `${size * scale}px`, backgroundImage: `url(${url})`, backgroundSize: `${size * scale * (num <= 493 ? 2 : 1)}px ${size * scale}px`,
      marginBottom: `${-pad * scale}px`, visibility: s.gone ? 'hidden' : undefined, '--pose': `${-size * scale}px`,
    }} />;
  };
  const v = session.outcome ? null : session.view;

  return <div class="battle" ref={root} onClick={e => { if (!(e.target as HTMLElement).closest('button')) hurry.current(); }}>
    <div class="view" style={{ backgroundImage: image(`fond-${bg}`) }}>
      <div class="stage" ref={stage} style={{ width: `${256 * scale}px`, height: `${144 * scale}px` }}>
        <i class="floor foe" style={{ backgroundImage: image(`sol-${floor}`) }} /><i class="floor me" style={{ backgroundImage: image(`sol-${floor}`) }} />
        {sprite('foe')}{sprite('me')}
        <div class="burst" ref={burst} /><div class="ball" ref={ball} hidden />
        {(['foe', 'me'] as const).map(who => shown[who] && <Plate key={who} who={who} s={shown[who]!} caught={session.kind === 'wild' && who === 'foe' && game.save.dex[shown.foe!.look.species] === 2} />)}
      </div>
    </div>
    <div class="console">
      <p class="say" role="status">{error || text}</p>
      {learning ? <div class="actions"><Learn mon={learning.mon} move={learning.move} onChoose={learning.done} /></div>
        : v && panel !== 'play' && <div class={`actions ${panel}`}>
          {panel === 'main' && <>
            <button onClick={() => { setError(''); setPanel('moves'); }}>Attaque</button>
            <button disabled={session.kind === 'player'} onClick={() => { setError(''); setPanel('bag'); }}>Sac</button>
            <button onClick={() => { setError(''); setPanel('party'); }}>Pokémon</button>
            {session.kind === 'player' ? <button onClick={() => { if (confirm('Abandonner le duel ?')) session.forfeit(); }}>Abandonner</button>
              : <button disabled={session.kind === 'trainer'} onClick={() => act({ run: true })}>Fuite</button>}
          </>}
          {panel === 'moves' && <>{v.moves.map(m => {
            const d = dex.moves.get(m.id);
            return <button key={m.id} class="move" style={{ '--t': TYPE_COLORS[d.type] }} disabled={m.disabled || m.pp <= 0} title={moveDescription(m.id)} onClick={() => act({ move: m.id })}>
              <b>{moveName(m.id)}</b><small>{typeName(d.type)}{d.basePower > 0 && `, ${d.basePower}`}<span>PP {m.pp}/{basePp(m.id)}</span></small></button>;
          })}<button class="quiet" onClick={back}>Retour</button></>}
          {panel === 'party' && <>{session.team.map(m => <button key={m.uid} class="pickmon" disabled={!v.switches.includes(m.uid)} onClick={() => act({ switch: m.uid })}><MonRow pack={pack} mon={m} now={m === v.active ? v.hp : m.hp} /></button>)}
            {!v.forced && <button class="quiet" onClick={back}>Retour</button>}</>}
          {panel === 'bag' && <BattleBag game={game} session={session} pack={pack} onUse={act} onBack={back} />}
          {panel === 'wait' && session.kind === 'player' && <button onClick={() => { if (confirm('Abandonner le duel ?')) session.forfeit(); }}>Abandonner</button>}
        </div>}
    </div>
  </div>;
}

function MonRow({ pack, mon, now }: { pack: Pack; mon: Mon; now: number }) {
  return <><MonImage pack={pack} mon={mon} size={44} /><span class="grow"><b>{monName(mon)}</b> N. {mon.level}{mon.status && now > 0 && <Status id={mon.status} />}<HpBar hp={now} max={maxHp(mon)} /></span><small>{now > 0 ? `${now}/${maxHp(mon)}` : 'K.O.'}</small></>;
}

function Status({ id }: { id: StatusId }) { const s = STATUS[id]; return s ? <span class="status" style={{ background: s[1] }}>{s[0]}</span> : null; }

/** Cartouche de PV. L'adversaire ne montre qu'une jauge. */
function Plate({ who, s, caught }: { who: Who; s: Shown; caught: boolean }) {
  return <div class={`plate ${who}`}>
    <div><b>{s.look.name}</b>{s.look.gender !== 'N' && <span class={`sex ${s.look.gender}`} aria-label={s.look.gender === 'M' ? 'mâle' : 'femelle'}>{s.look.gender === 'M' ? '♂' : '♀'}</span>}
      {s.look.shiny && <span title="Chromatique">★</span>}{caught && <span class="dot" title="Déjà attrapé" />}<span class="lv">N. {s.look.level}</span></div>
    <div class="bar"><Status id={s.status} /><HpBar hp={s.hp} max={s.max} /></div>
    {who === 'me' && <><div class="num">{s.hp} / {s.max}</div><div class="xp"><i style={{ width: `${s.exp * 100}%` }} /></div></>}
  </div>;
}

function BattleBag({ game, session, pack, onUse, onBack }: { game: Game; session: BattleSession; pack: Pack; onUse: (a: Action) => void; onBack: () => void }) {
  const [item, setItem] = useState<string | null>(null), [target, setTarget] = useState<Mon | null>(null);
  const bag = Object.entries(game.save.bag).filter(([id, n]) => { const i = ITEMS[id]; return n > 0 && i && !i.allParty && (i.ball || i.heal || i.cure || i.revive || i.pp || i.boost || i.focus); });
  const it = item ? ITEMS[item] : null;
  if (item && it && target) return <>{target.moves.map(m => <button key={m.id} onClick={() => onUse({ item, target: target.uid, move: m.id })}>{moveName(m.id)}<small>PP {m.pp}/{basePp(m.id)}</small></button>)}<button class="quiet" onClick={() => setTarget(null)}>Retour</button></>;
  if (item && it) return <>{session.team.map(m => <button key={m.uid} class="pickmon" onClick={() => it.pp && !it.allMoves ? setTarget(m) : onUse({ item, target: m.uid })}><MonRow pack={pack} mon={m} now={m.hp} /></button>)}<button class="quiet" onClick={() => setItem(null)}>Retour</button></>;
  return <>{!bag.length && <p>Rien d'utile dans le sac.</p>}
    {bag.map(([id, n]) => <button key={id} disabled={!!ITEMS[id].ball && session.kind !== 'wild'} onClick={() => ITEMS[id].ball || ITEMS[id].boost || ITEMS[id].focus ? onUse({ item: id }) : setItem(id)}>{itemName(id)}<small>× {n}</small></button>)}
    <button class="quiet" onClick={onBack}>Retour</button></>;
}
