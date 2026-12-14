/** Fond anime de l'ecran titre : la vraie region, survolee en direct, avec sa meteo, ses habitants et ses Pokemon. */
import { useEffect, useRef } from 'preact/hooks';
import { followerSheet } from '../game/followers.ts';
import { START_MAP } from '../game/start.ts';
import { KINDS, MAPS } from '../game/places.ts';
import { isNight } from '../game/growth.ts';
import { wildMon } from '../game/wild.ts';
import type { Pack } from '../world/assets.ts';
import { hourAt, seasonAt, weatherAt } from '../world/climate.ts';
import { World } from '../world/map.ts';
import { Puzzle } from '../world/puzzle.ts';
import { Roam, type Roamer } from '../world/roam.ts';
import { Actor, CELL, Scene } from '../world/scene.ts';
import titleJson from '../../content/title.json';

/** Trajets de la camera, en cases : elle glisse du premier point au dernier, puis passe au suivant. */
const SHOTS = titleJson.shots as [number, number][][];
/** Cases par seconde. */
const SPEED = 1.5;
/** Fondu entre deux plans, en millisecondes (voir .flyover dans style.css). */
const FADE = 900;

export function Flyover({ pack, at }: { pack: Pack; /** Lieu a montrer, au lieu du tour de la region. */ at: [number, number] | null }) {
  const box = useRef<HTMLDivElement>(null), where = useRef(at), cut = useRef<() => void>(() => undefined);
  where.current = at;
  useEffect(() => {
    const canvas = document.createElement('canvas'), world = new World(MAPS[START_MAP], KINDS), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.current!.append(canvas);
    let scene: Scene;
    // Pas de 3D disponible : le fond uni suffit.
    try { scene = new Scene(canvas, pack, KINDS); } catch (e) { console.warn('Fond animé indisponible', e); canvas.remove(); return; }
    const eye = new Actor(world), roam = new Roam(), roamers = new Map<Roamer, Actor>();
    let shot = Math.floor(Math.random() * SHOTS.length), leg = 0, gone = false, people: Actor[] = [], spot = '', changing = false;
    eye.fly = 2 * CELL;
    scene.add(eye);
    scene.target = eye;
    const wild = (x: number, y: number) => { const now = Date.now(), biome = world.biome(x, y); return wildMon({ biome, area: world.area(x, y), season: seasonAt(now), weather: weatherAt(now, biome), night: isNight(hourAt(now)), water: world.wet(x, y) ? 'surf' : undefined }, 0); };
    /** Habitants proches du trajet seulement : la region en compte des centaines. */
    const cast = (path: [number, number][]) => {
      people.forEach(a => scene.remove(a));
      people = world.map.npcs.filter(n => !n.when && path.some(([x, y]) => Math.abs(n.x - x) < 24 && Math.abs(n.y - y) < 16)).map(n => { const a = new Actor(world); void a.look(pack, n.char); scene.add(a); a.place(n.x, n.y, n.dir); return a; });
      for (const a of roamers.values()) scene.remove(a);
      roamers.clear();
      roam.clear();
    };
    const path = (): [number, number][] => where.current ? [where.current, [where.current[0] + 5, where.current[1] + 2], where.current] : SHOTS[shot];
    const show = async () => {
      if (changing) return;
      changing = true;
      canvas.dataset.on = 'false';
      await new Promise(ok => setTimeout(ok, FADE / 3));
      if (gone) return;
      const p = path();
      spot = String(where.current);
      leg = 1;
      eye.place(...p[0], 'down');
      cast(p);
      scene.jump();
      try { await scene.ready(); } catch (e) { console.error('Fond animé', e); }
      changing = false;
      if (gone) return;
      canvas.dataset.on = 'true';
      if (spot !== String(where.current)) void show();
    };
    cut.current = () => void show();
    scene.onFrame = dt => {
      if (changing) return;
      const { moved } = roam.tick(dt, { world, x: eye.near.x, y: eye.near.y, busy: () => false, make: wild, random: Math.random });
      for (const [r, a] of roamers) if (!roam.list.includes(r)) { scene.remove(a); roamers.delete(r); }
      for (const r of roam.list) if (!roamers.has(r)) { const a = new Actor(world); void a.look(pack, followerSheet(r.mon)); scene.add(a); a.place(r.x, r.y, r.dir); roamers.set(r, a); }
      for (const r of moved) roamers.get(r)?.walk(r.x, r.y, r.dir, 0.4);
      if (still || eye.moving) return;
      const p = path(), to = p[leg];
      if (!to) { if (where.current) { leg = 1; return; } shot = (shot + 1) % SHOTS.length; return void show(); }
      eye.walk(to[0], to[1], 'down', Math.max(0.1, Math.hypot(to[0] - eye.x, to[1] - eye.y) / SPEED));
      leg++;
    };
    void scene.setWorld(world, new Puzzle(world)).then(() => { if (!gone) { scene.start(); void show(); } }).catch(e => console.error('Fond animé', e));
    return () => { gone = true; for (const a of [...scene.actors]) scene.remove(a); scene.stop(); canvas.remove(); };
  }, [pack]);
  useEffect(() => { cut.current(); }, [at?.[0], at?.[1]]);
  return <div class="flyover" ref={box} aria-hidden />;
}
