/** Choix d'un personnage parmi ceux du pack. */
import { useMemo, useState } from 'preact/hooks';
import type { Pack } from '../world/assets.ts';

/** Pose de face d'un personnage. */
export function CharSprite({ pack, char, scale = 1 }: { pack: Pack; char: string; scale?: number }) {
  const i = pack.chars[char];
  if (!i) return <span class="sprite">?</span>;
  const frame = i.frames >= 16 ? 4 : i.frames === 8 ? 2 : 0;
  return <span class="sprite" style={{ width: `${i.w * scale}px`, height: `${i.h * scale}px`, backgroundImage: `url(${pack.url(`char/${char}.png`)})`, backgroundSize: `${i.w * i.frames * scale}px`, backgroundPositionX: `${-frame * i.w * scale}px` }} />;
}

export function Chars({ pack, value, onPick }: { pack: Pack; value: string; onPick: (char: string) => void }) {
  const [open, setOpen] = useState(false);
  const list = useMemo(() => Object.keys(pack.chars).filter(c => !c.startsWith('follow') && pack.chars[c].frames >= 16), [pack]);
  return <div class="chars"><span>Apparence</span><button type="button" aria-label="Changer l’apparence" onClick={() => setOpen(!open)}><CharSprite pack={pack} char={value} scale={2} /></button>
    {open && <div class="grid">{list.map(c => <button key={c} type="button" aria-label={c} aria-pressed={c === value} title={c} onClick={() => { onPick(c); setOpen(false); }}><CharSprite pack={pack} char={c} /></button>)}</div>}</div>;
}
