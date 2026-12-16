/**
 * Ecran « VS » au debut d'un combat contre un grand dresseur : deux bandes qui se croisent, l'adversaire en haut,
 * le joueur en bas, leurs portraits (src/world/portrait.ts) et un grand « VS » en pixels. Un clic ou une touche l'abrege.
 */
import { useEffect, useMemo, useRef } from 'preact/hooks';
import type { Versus } from '../game/game.ts';
import type { Look } from '../world/look.ts';
import { portrait, PORTRAIT } from '../world/portrait.ts';
import { music } from './kit.tsx';

/** Duree de l'ecran entier, sans clic. */
export const VERSUS_MS = 2600;

function image(look: Partial<Look>): string {
  const c = document.createElement('canvas');
  c.width = c.height = PORTRAIT;
  c.getContext('2d')!.putImageData(new ImageData(portrait(look), PORTRAIT, PORTRAIT), 0, 0);
  return c.toDataURL();
}

/** Couleur la plus vive de la tenue, pour la bande. */
export function bandColour(look: Partial<Look>): string {
  const rgb = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
  const score = (c: string) => { const v = rgb(c), hi = Math.max(...v), lo = Math.min(...v); return (hi - lo) * (0.4 + hi); };
  const all = [look.top1, look.hat1, look.top2, look.hair1, look.cape1, look.badge1, look.neck1, look.hat2].filter((c): c is string => !!c && /^#[0-9a-f]{6}$/i.test(c));
  return all.sort((a, b) => score(b) - score(a))[0] ?? '#d0485e';
}

/** « VS » en blocs de 10 x 12, comme une police de jeu. */
const GLYPHS = {
  V: ['###....###', '###....###', '###....###', '###....###', '.###..###.', '.###..###.', '.###..###.', '..######..', '..######..', '...####...', '...####...', '....##....'],
  S: ['.########.', '##########', '###....###', '###.......', '#########.', '.#########', '.......###', '.......###', '###....###', '##########', '.########.', '..........'],
};
function vsImage(): string {
  const gap = 3, w = 10, h = 12, pad = 2, c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = w * 2 + gap + pad * 2 + 2; c.height = h + pad * 2 + 2;
  const put = (dx: number, dy: number, colour: (y: number) => string) => (['V', 'S'] as const).forEach((ch, i) => GLYPHS[ch].forEach((row, y) => [...row].forEach((p, x) => {
    if (p !== '#') return;
    g.fillStyle = colour(y); g.fillRect(pad + i * (w + gap) + x + dx, pad + y + dy, 1, 1);
  })));
  // Ombre portee, contour, puis lettres blanches rayees de gris vers le bas.
  for (const [dx, dy] of [[2, 2], [1, 2], [2, 1]]) put(dx, dy, () => '#2b2f5a');
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) put(dx, dy, () => '#17131f');
  put(0, 0, y => (y === 5 || y === 8 ? '#b9bfd6' : y > 8 ? '#d6dbec' : '#ffffff'));
  return c.toDataURL();
}

export function VersusScreen({ vs, onDone }: { vs: Versus; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const pics = useMemo(() => ({ foe: image(vs.foe.look), me: image(vs.me.look), vs: vsImage() }), [vs]);
  const colours = useMemo(() => ({ foe: bandColour(vs.foe.look), me: bandColour(vs.me.look) }), [vs]);
  useEffect(() => {
    let gone = false;
    const end = () => { if (!gone) { gone = true; onDone(); } };
    const slam = setTimeout(() => music.effect('hitStrong'), 520);
    const fade = setTimeout(() => root.current?.classList.add('leaving'), VERSUS_MS - 320);
    const done = setTimeout(end, VERSUS_MS);
    return () => { clearTimeout(slam); clearTimeout(fade); clearTimeout(done); };
  }, [vs]);
  return <div class="versus" ref={root} role="img" aria-label={`${vs.me.name} contre ${vs.foe.title} ${vs.foe.name}`} style={{ '--foe': colours.foe, '--me': colours.me }}>
    <div class="band foe"><i class="lines" /><img class="face" src={pics.foe} alt="" /><p class="who"><small>{vs.foe.title}</small>{vs.foe.name}</p></div>
    <div class="band me"><i class="lines" /><img class="face" src={pics.me} alt="" /><p class="who">{vs.me.name}</p></div>
    <img class="vs" src={pics.vs} alt="" />
    <i class="flash" />
  </div>;
}
