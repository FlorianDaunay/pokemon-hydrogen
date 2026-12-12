/** Apercu en 3D, avec le moteur du jeu. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Pack } from '../world/assets.ts';
import { force, SEASON_NAMES, SEASONS, type Season } from '../world/climate.ts';
import { World, type PropKind } from '../world/map.ts';
import { Puzzle } from '../world/puzzle.ts';
import { Actor, Scene } from '../world/scene.ts';
import type { MapDoc } from './mapdoc.ts';

export function Preview({ pack, doc, kinds, version, at }: { pack: Pack; doc: MapDoc; kinds: Record<string, PropKind>; version: number; at: [number, number] }) {
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<{ scene: Scene; me: Actor; people: Actor[] } | null>(null);
  const [night, setNight] = useState(false), [season, setSeason] = useState<Season>('printemps');
  // L'editeur choisit l'heure et la saison : on ne decore pas une map de nuit sous la pluie.
  force.hour = night ? 23 : 12;
  force.season = season;
  force.weather = 'clair';
  useEffect(() => {
    const scene = new Scene(canvas.current!, pack, kinds), me = new Actor(new World(doc.toMap(), kinds));
    void me.look(pack, 'pl417');
    scene.add(me);
    scene.target = me;
    stage.current = { scene, me, people: [] };
    return () => { stage.current = null; scene.stop(); delete force.hour; delete force.season; delete force.weather; };
  }, [doc]);
  const started = useRef<MapDoc | null>(null);
  useEffect(() => {
    // Une rafale de coups de pinceau ne reconstruit la scene qu'une fois.
    const id = setTimeout(() => {
      const s = stage.current;
      if (!s) return;
      try {
        const world = new World(doc.toMap(), kinds), puzzle = new Puzzle(world);
        s.me.world = world;
        s.me.place(at[0], at[1], 'down');
        for (const p of s.people) s.scene.remove(p);
        s.people = [...world.map.npcs.map(n => { const a = new Actor(world); void a.look(pack, n.char); s.scene.add(a); a.place(n.x, n.y, n.dir); return a; }),
          ...puzzle.boulders.map(b => { const a = new Actor(world); void a.look(pack, 'pl82'); s.scene.add(a); a.place(b.x, b.y, 'down'); return a; })];
        s.scene.setWorld(world, puzzle).catch(e => console.error('Aperçu impossible', e));
        if (started.current !== doc) { started.current = doc; s.scene.start(); }
      } catch (e) { console.error('Aperçu impossible', e); }
    }, 250);
    return () => clearTimeout(id);
  }, [doc, version]);
  useEffect(() => { stage.current?.me.place(at[0], at[1], 'down'); }, [at[0], at[1]]);
  return <div class="preview3d"><canvas ref={canvas} aria-label="Aperçu en 3D" />
    <div class="row"><label>Saison<select value={season} onChange={e => setSeason(e.currentTarget.value as Season)}>{SEASONS.map(s => <option key={s} value={s}>{SEASON_NAMES[s]}</option>)}</select></label>
      <label class="check"><input type="checkbox" checked={night} onChange={e => setNight(e.currentTarget.checked)} />Nuit</label></div></div>;
}
