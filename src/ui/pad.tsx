/** Commandes tactiles : croix directionnelle et boutons, affiches seulement sur un ecran tactile. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Game } from '../game/game.ts';
import type { Dir } from '../game/types.ts';
import { Icon } from './icons.tsx';

/** Vrai sur telephone et tablette, ou des le premier appui du doigt sur un PC tactile. */
export function useTouch(): boolean {
  const [on, set] = useState(() => matchMedia('(pointer: coarse)').matches);
  useEffect(() => {
    const touch = (e: PointerEvent) => { if (e.pointerType === 'touch') set(true); };
    addEventListener('pointerdown', touch);
    return () => removeEventListener('pointerdown', touch);
  }, []);
  return on;
}

export function Pad({ game }: { game: Game }) {
  const cross = useRef<HTMLDivElement>(null), [dir, setDir] = useState<Dir | null>(null), [run, setRun] = useState(false);
  const steer = (d: Dir | null) => { setDir(d); game.steer(d); };
  useEffect(() => () => game.steer(null), []);
  const point = (e: PointerEvent) => {
    const r = cross.current!.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
    // Petite zone morte au centre, pour glisser d'une direction a l'autre sans a-coup.
    if (Math.hypot(x, y) > r.width * 0.12) steer(Math.abs(x) > Math.abs(y) ? x > 0 ? 'right' : 'left' : y > 0 ? 'down' : 'up');
  };
  return <div class="pad">
    <div class="cross" ref={cross} data-dir={dir ?? ''} role="group" aria-label="Croix directionnelle"
      onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); point(e); }}
      onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) point(e); }}
      onPointerUp={() => steer(null)} onPointerCancel={() => steer(null)} onLostPointerCapture={() => steer(null)}>
      {(['up', 'right', 'down', 'left'] as const).map(d => <i key={d} class={d}><Icon name="next" size={26} /></i>)}</div>
    <div class="keys2">{game.hasBike && <button class="b" aria-label="Vélo" aria-pressed={game.biking} onClick={() => { if (!game.battle && !game.engaged) game.pedal(); }}><Icon name="bike" size={24} /></button>}<button class="b" aria-label="Courir" aria-pressed={run} onClick={() => { game.hurry(!run); setRun(!run); }}><Icon name="run" size={24} /></button>
      <button class="a" aria-label="Action" onClick={() => game.interact()}>A</button></div></div>;
}
