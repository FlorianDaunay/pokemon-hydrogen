/**
 * Legendaires, Ligue et quetes de la Metropole sur la carte : `node tools/atomia/legendes.ts`. Deja lance, une seule fois.
 * Les Pokemon eux-memes sont dans content/legendes.json ; ici, les personnages, les steles et le batiment de la Ligue.
 */
import { Carver } from './carve.ts';
import type { Command, Condition } from '../../src/game/types.ts';

const a = new Carver('atomia'), f = new Carver('fonds'), s = new Carver('souterrain');
const say = (...t: string[]): Command[] => t.map(x => ({ say: x }));
const when = (c: Condition, then: Command[], other: Command[] = []): Command => ({ if: c, then, else: other });
const flag = (x: string): Condition => ({ flag: x }), quest = (q: string, step?: number): Condition => step ? { quest: q, step } : { quest: q }, not = (c: Condition): Condition => ({ not: c }), all = (...c: Condition[]): Condition => ({ all: c });
/** Nouvelles repliques, prioritaires tant que la condition est remplie. */
const first = (c: Carver, id: string, cond: Condition, then: Command[]) => { const n = c.map.npcs.find(x => x.id === id); if (!n?.script) throw new Error(id); n.script = [when(cond, then, n.script)]; };
const prop = (c: Carver, model: string, x: number, y: number) => { const p = c.map.props.find(q => q.model === model && q.x === x && q.y === y); if (!p) throw new Error(`${model} ${x},${y}`); return p; };

// --- Ligue ---
const cut = (x0: number, y0: number, x1: number, y1: number, t?: string) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { a.clear(x, y); if (t) a.T[y][x] = t; } };
cut(578, 176, 592, 187);
cut(580, 177, 590, 186, '.');
cut(584, 186, 586, 193, ',');
a.put('ligue', 580, 177, { id: 'ligue' });
a.talk('ligue-touriste', 'bl20', 588, 190, 'left', 'La Ligue Pokémon ! Quatre gardiens et un Maître, l’un après l’autre, sans aucun soin offert.', 'Si tu sors du bâtiment, il faut tout recommencer. Mon record : le hall.');

// --- Les trois geants et leur colosse ---
first(a, 'canyon-chercheur', { badges: 5 }, [when(flag('legende.regigigas.vu'), say('Le colosse s’est levé ?! Et tu es là pour le raconter. Assieds-toi. Je vais chercher un deuxième carnet.'), [when(quest('geants'), say('Ici : trois stèles, comme la course du jour. Au Sanctuaire Gelé : le moine sait ce qui dort dans la glace. Derrière les Monts Métalliques : une roche gravée, tout au nord.', 'Et aux Ruines d’Isotopia, un colosse assis. Il lui faudrait ses trois enfants devant lui.'),
  [...say('Les bols étaient encore sur les tables... parce que les habitants ont couru voir quelque chose. Trois géants, d’après mes relevés.', 'Un de pierre, ici. Un de glace, au Sanctuaire Gelé. Un de métal, derrière les Monts Métalliques. Les anciens les ont endormis avec des énigmes.'), { quest: 'geants' }])])]);
prop(a, 'statue-gardien', 402, 73).script = say('« Le géant de pierre ouvre les yeux comme le jour : d’abord à l’est, puis au plus haut, enfin à l’ouest. »');
const done = flag('geants.roche'), glow = 'La stèle brille encore d’une lueur orange.';
a.put('stele', 399, 76, { script: [when(done, say(glow), [{ set: 'geants.est' }, { set: 'geants.zenith', value: 0 }, ...say('Un soleil qui se lève est gravé sur la stèle. Elle s’allume quand tu la touches.')])] });
a.put('stele', 395, 75, { script: [when(done, say(glow), [when(flag('geants.est'), [{ set: 'geants.zenith' }, ...say('Un soleil haut dans le ciel. La deuxième stèle s’allume à son tour.')], say('Un soleil haut dans le ciel. La stèle reste froide.'))])] });
a.put('stele', 391, 76, { script: [when(done, say(glow), [when(flag('geants.zenith'), [{ set: 'geants.roche' }, ...say('Un soleil qui se couche. Les trois stèles brûlent ensemble...', 'Le sol tremble. Un amas de rochers vient de se lever !')], [{ set: 'geants.est', value: 0 }, ...say('Un soleil qui se couche. Toutes les stèles s’éteignent. Ce n’était pas le bon ordre.')])])] });
prop(a, 'glace-sculptee', 130, 88).script = [when(flag('geants.glace'), say('La glace est fendue de haut en bas. Il n’y a plus personne dedans.'), [...say('Un cristal de glace, plus haut que toi. Quelque chose semble dormir à l’intérieur. Ou alors, c’est ton reflet.'),
  when({ item: 'nevermeltice' }, [{ ask: 'Poser le Glacéternel contre le cristal ?', options: [{ text: 'Le poser', then: [{ take: 'nevermeltice' }, { set: 'geants.glace' }, ...say('Le Glacéternel se soude au cristal. La glace craque...')] }, { text: 'Le garder', then: [] }] }])])];
first(a, 'gel-moine', quest('geants'), say('Celui qui dort ici n’ouvre les yeux que pour une glace qui ne fond jamais.', 'Un Glacéternel. Il y en avait dans la Grotte de Givre, dans les souterrains, sous Aurore.'));
s.loot('nevermeltice', 113, 47);
a.put('roche-gravee', 322, 80, { script: [when(flag('geants.acier'), say('Les points gravés luisent doucement.'), [...say('« Trois frères endormis. À eux trois, vingt et un points sur le visage, et autant pour chacun. Combien en a le frère de métal ? »'),
  { ask: 'Combien de points ?', options: [{ text: 'Trois', then: say('Rien ne se passe. La roche a l’air déçue.') }, { text: 'Sept', then: [{ set: 'geants.acier' }, ...say('Sept points s’allument, un par un. Un bruit de métal, juste derrière toi...')] }, { text: 'Vingt et un', then: say('Rien ne se passe. La roche a l’air très déçue.') }] }])] });

// --- Forge ---
const forge = prop(a, 'roche-gravee', 478, 82);
forge.script = [...say('La roche est brûlante. « Un autre rêve de feu. Sa forge n’a pas refroidi. »'), when(flag('forge.allumee'), say('La Pierre Magma a fondu dans le creux. La roche bat comme un cœur.'), [{ quest: 'forge' }, when({ item: 'pierremagma' }, [...say('{joueur} repose la Pierre Magma dans le creux.'), { take: 'pierremagma' }, { set: 'forge.allumee' }, ...say('Un coup de marteau, sous l’île. Puis un autre. Il monte !')], say('Un creux, au milieu, de la taille d’un poing. Il y manque une pierre noire et chaude.'))])];
s.npc({ id: 'objet-pierremagma', char: 'pl85', x: 197, y: 123, dir: 'down', when: not(flag('forge.pierre')), script: [{ set: 'forge.pierre' }, { find: 'pierremagma' }] });

// --- Celebi ---
first(a, 'historienne', all(flag('isotopia.fin'), not(flag('legende.celebi.vu'))), [when(quest('temps'), say('Le vieil arbre du Bois des Murmures, près de la chapelle. Fais tinter le Glas devant lui.'), [...say('{joueur} ! J’ai retrouvé ceci dans une caisse d’Isotopia. Une cloche, sans un grain de poussière. Comme si on l’avait rangée hier.', 'On la sonnait au Bois des Murmures, devant le vieil arbre, pour remercier celle qui voyage dans le temps.'), { quest: 'temps' }, { find: 'grelot' }])]);
const tree = prop(a, 'vieil-arbre', 244, 206);
tree.script = [when(all({ item: 'grelot' }, not(flag('temps.sonne'))), [...say('{joueur} fait tinter le Glas. Une note claire, qui semble venir d’hier.', 'Toutes les feuilles du bois se taisent. Dans le creux de l’arbre, les deux lueurs s’approchent...'), { set: 'temps.sonne' }], tree.script!)];

// --- Lugia ---
first(a, 'capitaine-port', all(flag('colis.fin'), { badges: 6 }), [when(flag('legende.lugia.vu'), say('Alors il existe. Mon père avait raison. Je le lui dirai.'), [when(quest('chant'), say('Le pêcheur du Marais Salins, le conteur de la Rive du Lac Central, le vieux de la Tourbière. Chacun a gardé un couplet.', 'Ensuite, chante devant le temple de la Cité Engloutie. Au fond de la baie.'), [...say('Tu plonges, toi ? Alors écoute. Les marins avaient un chant pour endormir les tempêtes. Trois couplets. Le port a oublié les trois.', 'Mais le vent les a portés ailleurs : au Marais Salins, à la Rive du Lac Central, à la Tourbière Engloutie.'), { quest: 'chant' }])])]);
const verse = (id: string, n: number, ...t: string[]) => first(a, id, all(quest('chant'), not(flag(`chant.${n}`))), [...say(...t), { set: `chant.${n}` }]);
verse('salins-pecheur', 1, 'Le chant des marins ? Ma grand-mère le chantait en reprisant ses filets.', '« Dors, dors, grande aile blanche, la mer a replié ses draps... » Voilà. C’est tout ce qu’il m’en reste.');
verse('temoin-lac', 2, 'Le deuxième couplet ! Je le chante au lac tous les soirs, il ne s’est jamais plaint.', '« ...le vent n’a plus de place, pose ta tête sur le sable... »');
verse('tourbe-vieux', 3, 'Le village chantait la fin. C’est pour ça qu’il est en bas, si tu veux mon avis.', '« ...et quand la cloche sonne, ouvre un œil, et souviens-toi. »');
const temple = prop(f, 'temple', 87, 96);
temple.script = [when(flag('chant.fin'), say('Les portes sont ouvertes d’un souffle. Il n’y a plus que de l’eau noire, et une plume.'), [...temple.script!, when(quest('chant', 1), [...say('{joueur} chante. Dans l’eau, la voix porte loin, très loin.', 'Le corail se brise. Une ombre immense déplie ses ailes devant le temple...'), { set: 'chant.fin' }, { find: 'argentaile' }])])];

// --- Kyogre et Groudon ---
const statue = prop(f, 'statue-dragon', 140, 48);
statue.script = [...statue.script!, when(quest('mers'), [when(not(flag('mers.abysses')), [...say('{joueur} recopie la gravure.'), { set: 'mers.abysses' }])])];
s.put('fresque', 203, 107, { script: [...say('Une bête énorme, debout dans la lave. Le soleil est gravé juste au-dessus d’elle.', '« Quand il se lève, la mer recule. Quand il dort, les volcans se taisent. »'), when(all(quest('mers'), not(flag('mers.magma'))), [...say('{joueur} recopie la gravure.'), { set: 'mers.magma' }])] });
first(f, 'cite-archeologue', not(all(flag('legende.kyogre.vu'), flag('legende.groudon.vu'))), [when(flag('mers.orbes'), say('L’Orbe Bleu au Temple des Abysses, la nuit. L’Orbe Rouge à la Chambre de Magma, en plein jour. Et pas l’inverse, s’il te plaît.'), [when(quest('mers', 1), [...say('Les deux gravures... Regarde, posées côte à côte : c’est le même dessin. L’un se lève quand l’autre se couche.', 'J’ai trouvé ces deux orbes ici, dans la même boîte. Je crois qu’il valait mieux qu’ils ne se touchent pas. Prends-les. Un dans chaque poche.'), { set: 'mers.orbes' }, { find: 'orbebleu' }, { find: 'orberouge' }], [when(quest('mers'), say('Une gravure au Temple des Abysses, tout au nord. L’autre dans la Chambre de Magma, sous le Cratère.'), [...say('Hydra ! La ville existait donc. Les Gorges Anciennes n’ont pas été les premières.', 'On raconte qu’un gardien dort sous ce temple. Mais la ville en craignait deux autres : un de la mer, un de la terre.', 'Leurs gravures existent encore. L’une au Temple des Abysses, l’autre sous terre, dans la Chambre de Magma. Tu me les recopierais ?'), { quest: 'mers' }])])])]);

// --- Cauchemars ---
a.npc({ id: 'cristallin-mere', char: 'pl11', x: 190, y: 277, dir: 'down', script: [when(not({ badges: 5 }), say('Mon fils rêve de l’Arène toutes les nuits. Il pousse des rochers en dormant. Le lit a bougé deux fois.'), [when(flag('nuits.fin'), say('Toute la maison dort jusqu’à midi. C’est un nouveau problème, mais je le préfère.'),
  [when(quest('nuits', 2), [...say('Cette nuit, il a souri en dormant. Il m’a raconté un grand oiseau de lune. Merci, {joueur}.', 'Il a trouvé ceci sur son oreiller. Je crois que c’est à toi.'), { find: 'lunaile' }, { money: 10000 }, { set: 'nuits.fin' }], [when(quest('nuits'), say('La Géode à Ciel Ouvert est au sud du plateau. Ça commence dès que la nuit tombe.'), [...say('Plus personne ne dort au Plateau. Tous les enfants font le même cauchemar : un trou noir, dans les cristaux.', 'Ça vient de la Géode à Ciel Ouvert, au sud. La nuit. Je n’ose pas y aller.'), { quest: 'nuits' }])])])])] });

// --- Fuyards ---
a.npc({ id: 'valence-meteo', char: 'pl20', x: 409, y: 157, dir: 'down', when: flag('fission.fin'), script: [when(flag('legende.hooh.vu'), say('Trois éclairs et un arc-en-ciel. J’ai rendu mon bulletin. On m’a demandé si j’allais bien.'), [when(quest('eclairs', 1), say('Trois sur trois ! Le gardien du Nid des Rapaces connaît ces bêtes mieux que moi. Il vit sur la crête.'), [when(quest('eclairs'), say('Je les suis au radar : regarde ta carte, ils y sont tous les trois. Ils changent de coin toutes les vingt minutes.', 'Ils filent dès le premier tour. Mais ils gardent leurs blessures. Et un Pokémon endormi ne court pas.'),
  [...say('Je suis météorologue. Quand tu as arrêté leur machine, trois éclairs sont sortis du Cratère. Trois ! Par ciel bleu !', 'Un jaune, un rouge, un bleu. Ils courent dans toute la région. Des Pokémon, j’en suis sûre. Ils ont dû nourrir ce réacteur pendant des années.', 'Tiens, je branche mon radar sur ta carte. Tu les verras bouger.'), { quest: 'eclairs' }, { set: 'eclairs.libres' }])])])] });
a.npc({ id: 'nid-gardien', char: 'ss172', x: 358, y: 198, dir: 'right', script: [when(flag('legende.hooh.vu'), say('Je garde ce nid depuis soixante ans. Je n’attendais qu’un matin. C’était celui-là.'), [when(flag('eclairs.plume'), say('Attends le lever du jour, là, sur la crête. La plume brillera. Le reste n’est pas à nous de décider.'), [when(quest('eclairs', 1), [...say('Tu les as vus tous les trois ? La foudre, le feu, l’eau...', 'Une vieille tour a brûlé, autrefois. Trois Pokémon y sont restés. Un grand oiseau est descendu et les a relevés. Ils courent depuis, pour le retrouver.', 'Il m’a laissé cette plume quand j’étais enfant. Elle est tiède, ce matin. Je crois qu’elle te cherchait.'), { find: 'arcenciaile' }, { set: 'eclairs.plume' }], say('Les rapaces nichent ici depuis toujours. Le nid du haut est vide. Il est beaucoup trop grand pour eux.'))])])] });
a.npc({ id: 'couchant-fille', char: 'pl5', x: 103, y: 142, dir: 'right', script: [when(not({ badges: 5 }), say('Le soir, je compte les lumières dans le ciel. J’en ai deux de trop.'), [when(flag('freres.libres'), say('Elles passent toujours ensemble, ou presque. Quand l’une attend, l’autre fait le tour.'), [when(quest('freres', 1), [...say('Eux aussi les ont vues ! Alors je ne rêvais pas. Une rouge, une bleue. Un frère et une sœur, je crois.', 'J’ai tout noté sur ta carte : on sait où elles sont, maintenant. Prends ça, elles l’ont laissé tomber. Ça brille quand elles sont tristes.'), { find: 'souldew' }, { set: 'freres.libres' }],
  [when(quest('freres'), say('Il me faut deux autres témoins. Quelqu’un qui regarde le ciel, et quelqu’un qui regarde la mer.'), [...say('Tu les as vues ? Deux lumières qui se poursuivent au-dessus de la mer. Une rouge, une bleue. Papa dit que ce sont des avions.', 'Je connais un astronome à l’observatoire de la Dorsale, et la gardienne du phare, à Port Alluvial. S’ils les ont vues aussi, papa sera obligé de me croire.'), { quest: 'freres' }])])])])] });
first(a, 'crete-astronome', all(quest('freres'), not(flag('freres.observatoire'))), [...say('Deux lumières, une rouge et une bleue ? ...Ferme la porte.', 'Je les suis depuis trois ans. Je les ai rangées dans le dossier « poussières sur la lentille ». Dis à ton amie qu’elle a de bons yeux.'), { set: 'freres.observatoire' }]);
first(a, 'port-gardienne', all(quest('freres'), not(flag('freres.phare'))), [...say('Les deux lumières ? Je les vois les soirs de tempête. Elles tournent autour des bateaux perdus, jusqu’à ce qu’ils trouvent le phare.', 'Écris-le comme je te le dis : elles aident.'), { set: 'freres.phare' }]);

// --- Le reacteur ---
first(a, 'collegue', all(flag('noyau.fin'), not({ any: [flag('legende.zekrom.vu'), flag('legende.reshiram.vu')] })), [when(quest('coeur'), say('Le pupitre du réacteur, au quatrième sous-sol. Si un bouton clignote, réfléchis avant d’appuyer.'), [...say('{joueur}. La lumière dort, le courant est coupé. Et pourtant, les cadrans du réacteur bougent encore. Très peu. Deux aiguilles, l’une contre l’autre.', 'Il y avait autre chose, dessous. Quelque chose que même Irida n’avait pas vu. Va regarder le pupitre, veux-tu ?'), { quest: 'coeur' }])]);

// --- Grand magasin et television ---
first(a, 'metropole-magasin', flag('magasin.fin'), say('Le Grand magasin est ouvert ! Pierres, Balls, vitamines... J’ai acheté un escalator. Je ne sais pas où le mettre.'));
first(a, 'temoin-plateau', all(quest('magasin'), not(flag('magasin.pierres'))), [...say('Les pierres du Grand magasin ? On les a taillées ici, elles sont prêtes depuis six ans ! Personne n’est jamais venu signer le bon.', '{joueur} signe le bon. Les pierres partent pour Métropole.'), { set: 'magasin.pierres' }]);
a.npc({ id: 'covalence-artisan', char: 'ss130', x: 190, y: 179, dir: 'down', script: [when(all(quest('magasin'), not(flag('magasin.balls'))), [...say('Je fabrique des Balls à la main. Métropole m’en avait commandé mille. Puis plus rien, alors je les ai peintes. Toutes.', 'Ils en veulent toujours ? C’est vrai ? Je charge la charrette !'), { set: 'magasin.balls' }], say('Une bonne Ball, c’est comme une bonne maison : on doit avoir envie d’y rentrer.'))] });
first(a, 'port-matelot', all(quest('magasin'), not(flag('magasin.flacons'))), [...say('Des caisses pour le Grand magasin ? J’ai ça ! « Fragile. Haut. Non, l’autre haut. » Je m’assois dessus depuis six ans.', 'Les flacons sont intacts. Le premier camion pour Métropole est à moi.'), { set: 'magasin.flacons' }]);
first(a, 'metropole-tele', all({ badges: 3 }, not(flag('tv.fin'))), [...say('Tu as vu l’écran ? Métropole TV ne diffuse plus rien. Juste un logo orange, et une musique d’attente.', 'Des gens en uniforme sont entrés ce matin. Personne n’est ressorti.'), { quest: 'direct' }]);

a.save('La Ligue et les légendes sont en place.', (x, y) => x >= 576 && x <= 594 && y >= 174 && y <= 188 || Math.abs(x - 323) < 3 && Math.abs(y - 80) < 3 || Math.abs(x - 395) < 6 && Math.abs(y - 76) < 3);
f.save('Fonds marins à jour.');
s.save('Souterrain à jour.', (x, y) => Math.abs(x - 204) < 3 && Math.abs(y - 108) < 3);
