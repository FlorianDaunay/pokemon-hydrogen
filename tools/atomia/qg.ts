/** Quartier general de la Team Atomic : sa porte, son garde, et ceux qui y menent. Ne touche a rien d'autre ; peut etre relance. */
import fs from 'node:fs';
import type { Command } from '../../src/game/types.ts';

interface Spot { id?: string; x: number; y: number }
interface Person extends Spot { char: string; trainer?: string; dir: string; when?: unknown; script?: Command[] }
interface Doc { props: (Spot & { model: string })[]; npcs: Person[] }
const say = (...t: string[]): Command[] => t.map(text => ({ say: text }));
const edit = (name: string, f: (d: Doc) => void) => {
  const file = `content/maps/${name}.json`, text = fs.readFileSync(file, 'utf8'), doc = JSON.parse(text) as Doc;
  f(doc);
  const next = JSON.stringify(doc, null, 1) + (text.endsWith('\n') ? '\n' : '');
  if (next !== text.replaceAll('\r\n', '\n')) fs.writeFileSync(file, next);
  console.log(`${name} : ${next === text.replaceAll('\r\n', '\n') ? 'déjà à jour' : 'modifiée'}`);
};
const find = (d: Doc, id: string): Person => d.npcs.find(n => n.id === id) ?? (() => { throw new Error(`${id} introuvable`); })();

edit('souterrain', d => {
  if (!d.props.some(p => p.id === 'qg')) d.props.push({ model: 'porte-qg', x: 195, y: 104, id: 'qg' });
  find(d, 'sbire').char = 'atomic-sbire-f';
  const guard: Person = {
    id: 'garde-qg', char: 'atomic-sbire-h', x: 195, y: 105, dir: 'down', when: { not: { flag: 'battu.qg-garde' } },
    script: [{ if: { flag: 'qg.carte' }, then: [...say('Cette carte... C’est celle de Néo ! Alors c’est vrai, il nous a lâchés. Et toi, tu ne passes pas !'), { battle: 'qg-garde', win: say('J’ai ouvert la porte en tombant dessus. Ne le dis à personne.') }], else: say('Quartier général. Pas de carte, pas d’entrée.', 'Et arrête de regarder la porte comme ça, elle est timide.') }],
  };
  const at = d.npcs.findIndex(n => n.id === 'garde-qg');
  if (at >= 0) d.npcs[at] = guard; else d.npcs.push(guard);
});

edit('atomia', d => {
  const neo = find(d, 'transfuge'), friend = find(d, 'collegue');
  neo.char = 'neo';
  neo.when = { not: { flag: 'qg.carte' } };
  const first = neo.script![0], old = 'if' in first && 'quest' in first.if && first.if.quest === 'noyau' ? first.else![0] : first;
  neo.script = [{ if: { quest: 'noyau' }, then: [...say('Encore toi ! Écoute, j’ai fini de me cacher. Je m’appelle Néo.', 'Le réacteur tourne depuis cent vingt-neuf jours. À Isotopia, tout s’est arrêté au cent trentième.', 'Prends ma carte. L’entrée est juste en dessous, au fond de l’antichambre. Moi, je passe par les cuisines : je t’attends au dortoir.'), { set: 'qg.carte' }], else: [old] }];
  const top = friend.script![0];
  if (!('if' in top)) throw new Error('collegue : script inattendu');
  top.then = [{ if: { flag: 'noyau.fin' }, then: say('Les radiateurs de Valence sont froids ce matin. Les voisins sont descendus chez les voisins. Je n’avais jamais vu autant de monde dans la cage d’escalier.'), else: [
    { if: { quest: 'noyau', step: 5 }, then: [...say('Une couverture ?! Dix ans de recherches, et la réponse était... une couverture ?', 'La lumière dort, les Pokémon se réveillent. Et le courant d’Atomia reviendra autrement. On trouvera. Ensemble, cette fois.', 'Garde ceci. Je la réservais pour la découverte de ma vie. Je crois que c’était la tienne.'), { give: 'masterball' }, { set: 'noyau.fin' }], else: [
      { if: { quest: 'noyau' }, then: say('Le transfuge du Cratère a une carte d’accès. L’entrée est sous lui, dans l’antichambre. Sois prudent : Irida n’a jamais perdu.'), else: [
        { if: { badges: 7 }, then: [...say('{joueur} ! J’ai trouvé l’entrée du quartier général. Elle est dans les souterrains, juste sous le Cratère.', 'Il faut une carte d’accès. Ton transfuge en a forcément une.', 'Leur boss s’appelle Irida. Je l’ai connue étudiante. Elle était la meilleure d’entre nous, et elle dormait avec la lumière allumée.'), { quest: 'noyau' }], else: say('Je travaille toujours sur l’entrée du quartier général. Reviens quand tu auras sept Badges : là-dessous, ils ne plaisantent plus.') }] }] }] }];
  // Pluto, le petit dernier, suit la bande et admire de plus en plus le joueur : lac, ruines, puis quartier general.
  const little: Person[] = [
    { id: 'plutarque-lac', char: 'plutarque', x: 265, y: 182, dir: 'down', when: { all: [{ quest: 'reaction', step: 1 }, { not: { flag: 'reaction.fin' } }] }, script: [{ if: { flag: 'reaction.lieutenante' },
      then: say('Tu as battu Thora. Personne ne bat Thora ! Elle est partie bouder. Moi, je regarde encore l’endroit où c’est arrivé.', 'C’était... Bon. Je suis dans l’autre camp, alors je ne dis rien. Mais c’était beau.'),
      else: say('Moi, c’est Pluto. Je ne me bats pas, j’accompagne. Elle, c’est ma sœur Thora. Elle crie, mais elle est gentille.', 'Il y a toujours quelqu’un à suivre, dans la famille. C’est bien, je ne me perds jamais.') }] },
    { id: 'plutarque-ruines', char: 'plutarque', x: 479, y: 221, dir: 'down', when: { all: [{ quest: 'fission' }, { not: { flag: 'fission.fin' } }] }, script: [{ if: { flag: 'fission.isotopia' },
      then: say('Césaire aussi ?! Attends, je note. « Rester calme. Regarder son Pokémon, pas l’adversaire. » C’est bien ça que tu fais ?', 'Ne dis pas à Thora que je prends des notes sur toi.'),
      else: say('Oh, c’est toi, du lac ! Tu te souviens de moi ? Pluto, celui qui ne se bat pas.', 'J’ai commencé à m’entraîner. Un tout petit peu. À cause de toi. Enfin, grâce à toi.') }] },
  ];
  for (const n of little) { const at = d.npcs.findIndex(o => o.id === n.id); if (at >= 0) d.npcs[at] = n; else d.npcs.push(n); }
  // Les membres deja croises dans la region gardent leur visage : celui de leur fiche de dresseur.
  const sheets = JSON.parse(fs.readFileSync('content/trainers.json', 'utf8')) as { id: string; char: string }[];
  for (const n of d.npcs) if (n.char === 'template' && n.trainer?.startsWith('atomic-')) n.char = sheets.find(t => t.id === n.trainer)!.char;
});
