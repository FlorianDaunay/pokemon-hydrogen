/**
 * Ouvre les deux temples des fonds sur leurs donjons (tools/donjons.ts). `node tools/atomia/portes-temples.ts`, une seule fois.
 * Le temple de la Cite Engloutie s'ouvre une fois le chant fini, l'arche des Abysses une fois les Orbes rendus.
 * Fermee, la porte lit son script : c'est la qu'on chante, comme avant.
 */
import { Carver } from './carve.ts';
import type { Command } from '../../src/game/types.ts';

const c = new Carver('fonds'), say = (...lines: string[]): Command[] => lines.map(s => ({ say: s }));
const at = (model: string, x: number, y: number) => {
  const p = c.map.props.find(q => q.model === model && q.x === x && q.y === y);
  if (!p) throw new Error(`${model} introuvable en ${x},${y}`);
  return p;
};

const temple = at('temple', 87, 96);
Object.assign(temple, {
  model: 'temple-englouti', id: 'englouti', when: { flag: 'chant.fin' },
  script: [{
    if: { flag: 'chant.fin' },
    then: say('Les portes sont ouvertes. Un souffle froid monte du fond du temple, comme une respiration.'),
    else: [
      ...say('Les portes du temple sont scellées par le corail. Un chant grave monte de dessous.', 'La gravure montre un Pokémon immense, les ailes repliées, endormi au fond d’une fosse.'),
      {
        if: { quest: 'chant', step: 1 },
        then: [...say('{joueur} chante. Dans l’eau, la voix porte loin, très loin.', 'Le corail se brise. Les portes s’ouvrent, et tout au fond du temple, quelque chose d’immense déplie ses ailes...'), { set: 'chant.fin' }, { find: 'argentaile' }],
        else: [],
      },
    ],
  }] satisfies Command[],
});

const arch = at('arche', 139, 41);
Object.assign(arch, {
  model: 'arche-abysses', id: 'abysses', when: { flag: 'mers.orbes' },
  script: [{
    if: { flag: 'mers.orbes' },
    then: say('Sous l’arche, les signes brillent du même bleu que l’Orbe. Le passage est ouvert.'),
    else: say('Une arche couverte des mêmes signes que la statue. Entre ses piliers, l’eau est dure comme du verre.', 'Il faudrait comprendre ces gravures pour passer.'),
  }] satisfies Command[],
});

c.save('Temple de la Cité Engloutie et arche des Abysses ouverts sur leurs donjons.');
