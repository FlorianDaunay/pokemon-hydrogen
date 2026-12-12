import type { Mon } from '../game/types.ts';
import type { Pack } from '../world/assets.ts';
import { monImage, speciesName } from './names.ts';

export function MonImage({ pack, mon, size = 80 }: { pack: Pack; mon: Pick<Mon, 'species' | 'shiny' | 'gender'>; size?: number }) {
  const { url, num } = monImage(pack, mon);
  // Les planches 4G contiennent deux poses cote a cote, celles de 5G une seule.
  return <span class="sprite" role="img" aria-label={speciesName(mon.species)}
    style={{ width: `${size}px`, height: `${size}px`, backgroundImage: `url(${url})`, backgroundSize: num <= 493 ? `${size * 2}px ${size}px` : `${size}px` }} />;
}

export function HpBar({ hp, max }: { hp: number; max: number }) {
  const r = max > 0 ? hp / max : 0;
  return <span class="hp" role="meter" aria-label="PV" aria-valuemin={0} aria-valuemax={max} aria-valuenow={hp}><i style={{ width: `${hp > 0 ? Math.max(2, r * 100) : 0}%`, background: r > 0.5 ? '#2fae4a' : r > 0.2 ? '#d9a400' : '#d23b2f' }} /></span>;
}
