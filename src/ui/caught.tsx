/** Fiche d'un Pokemon tout juste attrape, et choix de son surnom. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { speciesNum } from '../game/mons.ts';
import type { Mon } from '../game/types.ts';
import type { Pack } from '../world/assets.ts';
import { Icon, Sex, Types } from './icons.tsx';
import { music } from './kit.tsx';
import { MonImage } from './mon.tsx';
import { abilityName, natureName, speciesName } from './names.ts';

/** Surnom de 12 lettres au plus ; vide, le Pokemon garde le nom de son espece. */
export function rename(m: Mon, name: string): void {
  const n = name.trim().slice(0, 12);
  if (n && n !== speciesName(m.species)) m.nickname = n; else delete m.nickname;
}

/** Champ de surnom avec ses deux boutons. */
export function Nickname({ mon, onDone, cancel = 'Garder son nom' }: { mon: Mon; onDone: () => void; cancel?: string }) {
  const [name, setName] = useState(mon.nickname ?? ''), field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus(), []);
  return <form class="nickname" onSubmit={e => { e.preventDefault(); rename(mon, name); onDone(); }}>
    <label>Surnom<input ref={field} value={name} maxLength={12} placeholder={speciesName(mon.species)} onInput={e => setName(e.currentTarget.value)} /></label>
    <div class="row"><button class="primary" type="submit"><Icon name="check" size={18} />Valider</button><button type="button" onClick={onDone}>{cancel}</button></div>
  </form>;
}

export function Caught({ pack, mon, onDone }: { pack: Pack; mon: Mon; onDone: () => void }) {
  const [naming, setNaming] = useState(false);
  useEffect(() => music.cry(speciesNum(mon.species)), []);
  return <div class="caught">
    <button class="portrait alive" title="Écouter son cri" onClick={() => music.cry(speciesNum(mon.species))}><MonImage pack={pack} mon={mon} size={96} /></button>
    <div class="grow">
      <h3>{speciesName(mon.species)} <Sex of={mon.gender} />{mon.shiny && <span class="shiny" title="Chromatique">★</span>}</h3>
      <p class="tags"><span class="lv">N. {mon.level}</span><Types species={mon.species} /></p>
      <small>Nature {natureName(mon.nature)}, talent {abilityName(mon.ability)}</small>
      {naming ? <Nickname mon={mon} onDone={onDone} /> : <>
        <p>Veux-tu donner un surnom à {speciesName(mon.species)} ?</p>
        <div class="row"><button class="primary" onClick={() => setNaming(true)}><Icon name="pen" size={18} />Lui donner un surnom</button><button onClick={onDone}>Non merci</button></div></>}
    </div>
  </div>;
}
