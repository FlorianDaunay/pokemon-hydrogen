/** Quete du Mega-Bracelet, aux Irradies : `node tools/atomia/mega.ts`. Deja lance, une seule fois. */
import { Carver } from './carve.ts';
import type { Command, Condition } from '../../src/game/types.ts';

const a = new Carver('atomia');
const say = (...t: string[]): Command[] => t.map(x => ({ say: x }));
const when = (c: Condition, then: Command[], other: Command[] = []): Command => ({ if: c, then, else: other });
const npc = a.map.npcs.find(n => n.id === 'irradie-scientifique');
if (!npc?.script || JSON.stringify(npc.script).includes('megaring')) throw new Error('Script deja lance');
const gem = (text: string, id: string) => ({ text, then: [{ find: id }, { set: 'mega.fin' }, ...say('Fais-la tenir à ton Pokémon. En combat, touche le bracelet, puis choisis une attaque. Une seule fois par combat, et il redevient lui-même après.', 'Les autres gemmes ? Les champions les collectionnent. Bats-les en revanche, ils en perdent une de temps en temps.')] as Command[] });
npc.script = [when({ badges: 5 }, [when({ flag: 'mega.fin' }, say('Alors, cette Méga-Évolution ? Les champions gardent d’autres gemmes. Va les affronter en revanche.'), [
  when({ quest: 'mega', step: 1 }, [...say('Les éclats ! Regarde comme ils vibrent quand ils sont près de toi. Non, pas de toi : de ton équipe.', 'L’énergie du Cratère fait évoluer un Pokémon au-delà de sa dernière forme. Un instant seulement. Et seulement s’il te fait confiance.', 'J’ai serti un éclat dans ce bracelet. Il est à ta taille, j’ai l’œil.'), { find: 'megaring' },
    { ask: 'Il me reste trois gemmes. Laquelle veux-tu ?', options: [gem('Celle d’Ectoplasma', 'gengarite'), gem('Celle de Lucario', 'lucarionite'), gem('Celle de Carchacrok', 'garchompite')] }],
  [when({ quest: 'mega' }, say('Tesla et Luce, dans la clairière, un peu plus à l’est. Ils ont ramassé mes éclats et refusent de les rendre sans combattre.'),
    [...say('Tu as vu ? Tes Pokémon brillent un peu, en bordure du Cratère. Ce n’est pas le rayonnement. C’est autre chose.', 'J’avais trouvé des éclats qui réagissent à eux. Tesla et Luce me les ont pris « pour les étudier ». Ils ne les rendent qu’à ceux qui les battent.', 'Tu veux bien me les rapporter ? J’ai une idée de ce qu’on peut en faire.'), { quest: 'mega' }])]),
])], npc.script)];
a.save('La quête du Méga-Bracelet est en place.');
