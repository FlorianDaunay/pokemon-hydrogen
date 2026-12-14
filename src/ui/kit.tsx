/** Morceaux communs a l'ecran titre et au jeu. */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Music } from '../audio/music.ts';
import type { Save } from '../game/types.ts';
import type { Pack } from '../world/assets.ts';
import { outfitId, sheetOf, wear } from '../world/outfit.ts';
import { Icon, type IconName } from './icons.tsx';

export const music = new Music();
export const date = (t: number) => new Date(t).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
export const playTime = (s: number) => `${Math.floor(s / 3600)} h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}`;

export function exportSave(save: Save): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(save, null, 1)], { type: 'application/json' }));
  a.download = `hydrogen-${save.name}-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

export function FileButton({ accept, onFile, children, icon }: { accept: string; icon: IconName; onFile: (f: File) => void; children: ComponentChildren }) {
  const input = useRef<HTMLInputElement>(null);
  return <>
    <button type="button" onClick={() => input.current?.click()}><Icon name={icon} />{children}</button>
    <input ref={input} type="file" accept={accept} hidden onChange={e => {
      const f = e.currentTarget.files?.[0];
      if (f) onFile(f);
      e.currentTarget.value = '';
    }} />
  </>;
}

/** Volume de la musique, garde dans ce navigateur. */
export function Volume() {
  const [v, set] = useState(music.volume);
  return <label class="volume"><Icon name="music" />Musique<input type="range" min={0} max={1} step={0.05} value={v} onInput={e => set(music.volume = Number(e.currentTarget.value))}
    onChange={e => e.currentTarget.blur() /* rend le clavier au jeu */} /><span>{v ? `${Math.round(v * 100)} %` : 'coupée'}</span></label>;
}

/** Une pose d'une planche de personnage. `walk` : il marche sur place, de face. */
export function Sprite({ pack, char, frame = 4, scale, walk }: { pack: Pack; char: string; frame?: number; scale: number; walk?: boolean }) {
  const i = pack.chars[char];
  if (!i) return <span class="sprite" style={{ width: `${32 * scale}px`, height: `${32 * scale}px` }} />;
  return <span class={`sprite${walk ? ' walking' : ''}`} style={{
    width: `${i.w * scale}px`, height: `${i.h * scale}px`, backgroundImage: `url(${pack.url(`char/${char}.png`)})`,
    backgroundSize: `${i.w * i.frames * scale}px`, backgroundPositionX: `${-frame * i.w * scale}px`, '--w': `${-i.w * scale}px`,
  }} />;
}

/** Un joueur dans sa tenue, des qu'elle est prete. */
export function Person({ pack, look, colors, id = outfitId(look ?? 'hero', colors), scale, walk }: { pack: Pack; look?: string; colors?: Record<string, string>; id?: string; scale: number; walk?: boolean }) {
  // La tenue precedente reste affichee pendant que la suivante se prepare.
  const [ready, set] = useState('');
  useEffect(() => { let on = true; void wear(pack, id).then(() => { if (on) set(id); }); return () => { on = false; }; }, [pack, id]);
  return <Sprite pack={pack} char={ready ? sheetOf(ready) : ''} scale={scale} walk={walk} />;
}
