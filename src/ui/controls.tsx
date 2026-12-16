/** Reglage des touches et de la manette, et annonce d'une manette branchee. */
import { useEffect, useState } from 'preact/hooks';
import { ACTIONS, assign, brand, brandLabel, brandOf, buttonName, capture, current, DEFAULTS, isCapturing, keyName, pads, save, subscribe, unassign, type Action } from '../input/controls.ts';

function useControls(): void {
  const [, set] = useState(0);
  useEffect(() => subscribe(() => set(n => n + 1)), []);
}

export function Controls() {
  useControls();
  const [wait, setWait] = useState<{ action: Action; pad: boolean } | null>(null);
  useEffect(() => () => capture(null), []);
  useEffect(() => { if (!isCapturing()) setWait(null); });
  const b = current(), br = brand(), connected = [...pads.values()];
  const listen = (action: Action, pad: boolean) => {
    setWait({ action, pad });
    capture(i => { if (('pad' in i) === pad) save(assign(current(), action, i)); setWait(null); });
  };
  const add = (action: Action, pad: boolean) => wait?.action === action && wait.pad === pad
    ? <button class="listening" onClick={() => { capture(null); setWait(null); }}>{pad ? 'Appuie sur un bouton…' : 'Appuie sur une touche…'}</button>
    : <button class="add" aria-label={pad ? 'Ajouter un bouton' : 'Ajouter une touche'} title="Ajouter" onClick={() => listen(action, pad)}>+</button>;
  return <>
    <p class="hint">{connected.length ? `Manette : ${connected.map(id => `${brandLabel(brandOf(id))} (${id.replace(/\s*\(.*$/, '')})`).join(', ')}.` : 'Branche une manette (Xbox, PlayStation, Switch…) et appuie sur un de ses boutons pour la faire reconnaître.'}
      {' '}Le stick gauche marche aussi. Dans les menus, la croix choisit et le bouton Valider confirme.</p>
    <table class="controls"><thead><tr><th>Action</th><th>Clavier</th><th>Manette</th></tr></thead><tbody>
      {ACTIONS.map(({ id, label }) => <tr key={id}><th>{label}</th>
        <td>{b.keys[id].map(code => <span class="bind" key={code}><kbd>{keyName(code)}</kbd><button aria-label={`Retirer ${keyName(code)}`} title="Retirer" onClick={() => save(unassign(current(), id, { key: code }))}>×</button></span>)}
          {!b.keys[id].length && <em>aucune</em>}{add(id, false)}</td>
        <td>{b.pad[id].map(n => <span class="bind" key={n}><kbd>{buttonName(n, br)}</kbd><button aria-label={`Retirer ${buttonName(n, br)}`} title="Retirer" onClick={() => save(unassign(current(), id, { pad: n }))}>×</button></span>)}
          {!b.pad[id].length && <em>aucun</em>}{add(id, true)}</td></tr>)}
    </tbody></table>
    <button onClick={() => { capture(null); save(DEFAULTS); }}>Rétablir les touches d’origine</button></>;
}

/** Quelques secondes de message quand une manette arrive ou s'en va. */
export function PadNotice() {
  const [text, setText] = useState(''), [seen, setSeen] = useState(() => new Set(pads.values()));
  useEffect(() => subscribe(() => {
    const now = new Set(pads.values());
    const came = [...now].find(id => !seen.has(id)), left = [...seen].find(id => !now.has(id));
    if (came) setText(`Manette ${brandLabel(brandOf(came))} détectée`);
    else if (left) setText('Manette débranchée');
    else return;
    setSeen(now);
  }), [seen]);
  useEffect(() => { if (!text) return; const t = setTimeout(() => setText(''), 3000); return () => clearTimeout(t); }, [text]);
  return text ? <p class="padnote" role="status">{text}</p> : null;
}
