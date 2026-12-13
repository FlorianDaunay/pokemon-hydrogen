/**
 * Habitants et dresseurs de la region. Chacun est pose sur la case libre la plus proche de `near`, dans la zone `area`, hors des chemins.
 * Ajouter les nouveaux venus sur la carte : `node tools/atomia/add-people.ts` (ne touche a rien d'autre, meme si la carte a ete editee).
 * Equipes et repliques des dresseurs : content/trainers.json. Quetes : content/quests.json. Les personnages importants utilisent `template`.
 */
import type { Command, Condition } from '../../src/game/types.ts';
import type { Npc } from '../../src/world/map.ts';
import { SIZE, SKETCH, type Pt } from './plan.ts';

export interface Person extends Omit<Npc, 'x' | 'y'> { area: string; /** En pixels du croquis. */ near: Pt }

type Text = string | string[];
const lines = (t: Text): Command[] => (Array.isArray(t) ? t : [t]).map(say => ({ say }));
/** Habitant qui ne fait que parler. */
const talk = (id: string, char: string, area: string, near: Pt, text: Text, dir: Npc['dir'] = 'down'): Person => ({ id, char, area, near, dir, script: lines(text) });
/** Dresseur au bord de la route. `range` : il defie qui passe devant lui. */
const foe = (id: string, char: string, area: string, near: Pt, range = 0, when?: Condition): Person =>
  ({ id, char, area, near, dir: 'down', trainer: id, ...range ? { sight: { range } } : {}, ...when ? { when } : {} });
/**
 * Donneur de quete : il propose, relance, recompense a la derniere etape, puis remercie.
 * L'etape finale de la quete attend le drapeau `<quete>.fin`.
 */
const giver = (quest: string, last: number, text: { offer: Text; wait: Text; done: Text; thanks: Text }, reward: Command[], start: Command[] = []): Command[] => [
  { if: { flag: `${quest}.fin` }, then: lines(text.thanks), else: [
    { if: { quest, step: last }, then: [...lines(text.done), ...reward, { set: `${quest}.fin` }], else: [
      { if: { quest }, then: lines(text.wait), else: [...lines(text.offer), ...start, { quest }] },
    ] },
  ] },
];
/** Personne a qui l'on parle pendant une quete. */
const step = (quest: string, flag: string, during: Text, otherwise: Text, more: Command[] = []): Command[] => [
  { if: { all: [{ quest }, { not: { flag } }] }, then: [...lines(during), ...more, { set: flag }], else: lines(otherwise) },
];

/** Case de la carte, en reperes du croquis. */
const on = (x: number, y: number): Pt => [x / SIZE.w * SKETCH.w, y / SIZE.h * SKETCH.h];
/** Donne un objet une seule fois. */
const present = (item: string, text: Text, after: Text): Command[] => [{ if: { item }, then: lines(after), else: [...lines(text), { give: item }] }];

export const PEOPLE: Person[] = [
  // --- Eau : cannes et CS ---
  { id: 'pecheur-port', char: 'pl52', area: 'Port Alluvial', near: on(270, 300), dir: 'down', script: present('oldrod',
    ['Ça mord bien, par ici ! Tiens, prends ma vieille Canne, j’en ai trois autres.', 'Mets-toi face à l’eau et lance la ligne. Dès que tu vois un point d’exclamation, ferre !'], 'Patience, et ferre au bon moment. Les meilleures prises demandent une meilleure canne.') },
  { id: 'navigatrice', char: 'pl54', area: 'Port Alluvial', near: on(290, 305), dir: 'down', script: [{ if: { item: 'cs03' }, then: lines(['Les îles du sud-ouest valent le détour. On y croise une nageuse redoutable.', 'Attention aux chutes : on les descend sans mal, mais pour les remonter il faut Cascade.']), else: [
    { if: { badges: 1 }, then: [...lines(['Un Badge ! Alors la mer est à toi. Voici la CS Surf.', 'Si personne dans ton équipe ne sait nager, mon Lokhlass te portera.']), { give: 'cs03' }], else: lines('La mer ne pardonne pas aux débutants. Reviens me voir avec un Badge, et je t’apprendrai à surfer.') }] }] },
  foe('iles-marina', 'pl63', 'Région d’Atomia', on(84, 293)),
  { id: 'ermite-canne', char: 'pl52', area: 'Région d’Atomia', near: on(63, 257), dir: 'down', script: present('goodrod',
    ['De la visite ? Sur mon île ? Tu dois vraiment aimer la mer.', 'Prends cette Super Canne. Elle remonte des Pokémon que la vieille ne sentait même pas passer.'], 'La nuit, d’autres Pokémon mordent. Reviens essayer.') },
  { id: 'plongeuse-lac', char: 'pl63', area: 'Région d’Atomia', near: on(273, 158), dir: 'down', script: [{ if: { item: 'cs06' }, then: lines('Là où l’eau est sombre, tu peux plonger. Le fond du lac mène plus loin que tu ne crois.'), else: [
    { if: { item: 'cs05' }, then: [...lines(['Tu sais remonter les cascades ? Alors tu as le souffle qu’il faut.', 'Voici la CS Plongée. Cherche les eaux sombres : au fond, des tunnels relient les mers, ce lac et le réseau souterrain.']), { give: 'cs06' }], else: lines('Le fond de ce lac cache un passage. Mais je n’apprends à plonger qu’à ceux qui maîtrisent Cascade. Une nageuse l’enseigne dans les îles du sud-ouest.') }] }] },
  { id: 'maitre-peche', char: 'pl52', area: 'Région d’Atomia', near: on(566, 78), dir: 'down', script: present('superrod',
    ['Les eaux chaudes du volcan attirent les plus gros. Je n’ai plus l’âge de les remonter.', 'Toi, si. Voici ma Méga Canne.'], 'Des Leviator, des Relicanth... Il faut du temps, mais ils sont là.') },
  { id: 'fille', char: 'pl5', area: 'Bourg Hydrogène', near: [677, 543], dir: 'down', script: [
    { if: { quest: 'reperage', step: 1 }, then: [
      { if: { flag: 'reperage.fin' }, then: [{ say: 'Merci encore, {joueur} !' }], else: [{ say: 'Tu les as vus tous les deux ? Merci {joueur}, voilà une Potion.' }, { give: 'potion' }, { set: 'reperage.fin' }] },
    ], else: [{ say: 'Salut {joueur} ! Tu peux aller voir mon frère à Port Alluvial et le randonneur du Quartier Atome-Sud ? Commence par qui tu veux.' }, { quest: 'reperage' }] },
  ] },
  { id: 'garcon', char: 'pl2', area: 'Port Alluvial', near: [588, 642], dir: 'down', script: [{ say: 'J’adore regarder les bateaux ! Dis à ma sœur que je rentre bientôt.' }, { set: 'reperage.port' }] },
  { id: 'randonneur', char: 'pl19', area: 'Quartier Atome-Sud', near: [770, 600], dir: 'down', script: [{ say: 'J’ai marché depuis les Gorges. On raconte que la Team Atomic prépare un sale coup...' }, { set: 'reperage.atome-sud' }] },
  { id: 'tom', char: 'pl2', area: 'Route 1', near: [705, 495], dir: 'down', trainer: 'route1-tom' },

  // --- Trame principale, chapitre 1 : trois affaires dans l'ordre que l'on veut ---
  { id: 'professeure', char: 'template', area: 'Quartier Atome-Sud', near: [760, 585], dir: 'down', script: giver('reaction', 2, {
    offer: ['Je dirige le laboratoire d’Atome-Sud. Trois de mes capteurs d’énergie ont été volés cette semaine.', 'À chaque fois, des gens en uniforme traînaient à côté : la Team Atomic. On les a revus sur la Route 2, sur la Route 6 et à Métropole.', 'La police ne me croit pas. Toi, {joueur}, tu as l’air de savoir te défendre. Commence par où tu veux !'],
    wait: 'La Team Atomic a été vue sur la Route 2, sur la Route 6 et à Métropole. Si tu as déjà tout récupéré, quelqu’un d’important risque de t’attendre au Lac Central.',
    done: ['Mes capteurs ! Et tu as tenu tête à une de leurs lieutenants ? Incroyable.', 'Regarde les relevés : ils cherchent une source d’énergie enfouie sous le Cratère de l’Atome, de l’autre côté de la Dorsale.', 'Les cols n’ouvrent qu’aux Dresseurs qui ont 4 Badges. Prends ceci, et va voir mon collègue à Valence quand tu y seras.'],
    thanks: 'Mon collègue t’attend à Valence, derrière la Dorsale. Sois prudent.',
  }, [{ give: 'expshare' }, { give: 'rarecandy', count: 2 }]) },
  foe('atomic-route2', 'template', 'Route 2', [650, 592], 4, { not: { flag: 'reaction.route2' } }),
  foe('atomic-route6', 'template', 'Route 6', [300, 400], 4, { not: { flag: 'reaction.route6' } }),
  foe('atomic-metropole', 'template', 'Métropole', [690, 385], 0, { not: { flag: 'reaction.metropole' } }),
  foe('atomic-lieutenante', 'template', 'Rive du Lac Central', [560, 388], 0, { all: [{ quest: 'reaction', step: 1 }, { not: { flag: 'reaction.lieutenante' } }] }),

  // --- Chapitre 2, derriere la Dorsale ---
  { id: 'collegue', char: 'pl27', area: 'Valence', near: [866, 342], dir: 'down', script: giver('fission', 2, {
    offer: ['C’est toi qui as récupéré les capteurs d’Atome-Sud ? On m’a prévenu de ton arrivée.', 'La Team Atomic fouille les Ruines d’Isotopia et pompe les Sources d’Alkali. Chaque équipe obéit à un capitaine.', 'Sans ces deux chantiers, leur projet sous le Cratère prendra des mois de retard.'],
    wait: 'Un capitaine aux Ruines d’Isotopia, une capitaine aux Sources d’Alkali. Ensuite, va jeter un œil au Cratère de l’Atome.',
    done: ['Une machine sous le Cratère, qui aspire l’énergie des Pokémon ? C’est encore pire que ce que je craignais.', 'Leur quartier général doit être là-dessous. Je cherche un moyen d’ouvrir l’entrée. En attendant, garde ceci : tu en auras besoin.'],
    thanks: 'Je travaille toujours sur l’entrée du quartier général. Continue à entraîner ton équipe !',
  }, [{ give: 'rarecandy', count: 3 }, { give: 'maxrevive', count: 2 }]) },
  foe('atomic-isotopia', 'template', 'Ruines d’Isotopia', [1010, 480], 0, { not: { flag: 'fission.isotopia' } }),
  foe('atomic-alkali', 'template', 'Sources d’Alkali', [932, 230], 0, { not: { flag: 'fission.alkali' } }),
  { id: 'transfuge', char: 'template', area: 'Cratère de l’Atome', near: [893, 432], dir: 'down', script: step('fission', 'fission.cratere',
    ['Chut ! J’étais avec eux. Je n’en peux plus.', 'Sous nos pieds, la boss fait construire un réacteur. Il se nourrit de l’énergie des Pokémon. Elle dit que la région n’aura plus jamais froid...', 'Elle y croit vraiment, c’est ça le pire. Répète-le à quelqu’un qui pourra l’arrêter.'],
    'Cet endroit vibre jour et nuit. Je ne devrais pas être ici, et toi non plus.') },

  // --- Quetes secondaires, partie 1 ---
  { id: 'capitaine-port', char: 'pl54', area: 'Port Alluvial', near: [600, 630], dir: 'down', script: giver('colis', 1, {
    offer: ['J’ai un colis pour la fleuriste de Métropole, mais je ne peux pas quitter mon bateau.', 'Tu me rendrais service ? Attention, c’est fragile.'],
    wait: 'La fleuriste habite à Métropole. Elle porte une ombrelle, tu ne peux pas la rater.',
    done: 'Elle l’a bien reçu ? Merci ! Tiens, ça flotte et ça attrape tout ce qui nage.', thanks: 'Bon vent, {joueur} !',
  }, [{ give: 'netball', count: 5 }]) },
  { id: 'fleuriste', char: 'pl53', area: 'Métropole', near: [645, 380], dir: 'down', script: step('colis', 'colis.remis',
    ['Un colis du port ? Mes graines ! Elles viennent de très loin.', 'Dis au marin que tout est arrivé entier.'], 'Au printemps, les pétales volent jusque dans la ville. Reviens un jour de beau temps.') },

  { id: 'enfant-malade', char: 'pl6', area: 'Marais Salins', near: [222, 395], dir: 'down', script: [
    { if: { flag: 'remede.fin' }, then: lines('Mon Axoloto court partout maintenant. Enfin... il essaie.'), else: [
      { if: { quest: 'remede' }, then: [
        { if: { item: 'antidote' }, then: [...lines('Un Antidote ! Je peux vraiment le prendre ?'), { take: 'antidote' }, ...lines('Regarde, il va déjà mieux ! Mon papi m’avait donné ça, mais c’est à toi maintenant.'), { give: 'bigmushroom' }, { give: 'duskball', count: 3 }, { set: 'remede.fin' }],
          else: lines('Mon Axoloto a toujours mal... Un Antidote, ça se trouve à la Boutique.') },
      ], else: [...lines(['Mon Axoloto a mangé une baie bizarre, il est empoisonné...', 'Tu n’aurais pas un Antidote, s’il te plaît ?']), { quest: 'remede' }] },
    ] },
  ] },

  { id: 'reporter', char: 'pl20', area: 'Métropole', near: [670, 360], dir: 'down', script: giver('reportage', 1, {
    offer: ['Je prépare un reportage : « Atomia vue par ses habitants ».', 'Il me faut un témoignage du Lac Central, un du Plateau Cristallin et un des Gorges Anciennes. Tu t’en charges ?'],
    wait: 'Il me faut le Lac Central, le Plateau Cristallin et les Gorges Anciennes. L’ordre m’est égal, c’est au montage que tout se joue !',
    done: 'Quels récits ! La légende du lac, le chant des cristaux, l’empreinte géante... Voilà ta part !', thanks: 'Mon reportage passe en boucle à la télé du Centre. Enfin, quand elle marche.',
  }, [{ money: 5000 }, { give: 'soothebell' }]) },
  { id: 'temoin-lac', char: 'pl16', area: 'Rive du Lac Central', near: [548, 395], dir: 'down', script: step('reportage', 'reportage.lac',
    ['Un témoignage pour la télé ? On raconte que le lac s’est rempli en une seule nuit.', 'Au matin, un Pokémon que personne n’avait jamais vu buvait au bord. Moi, je l’ai vu. Enfin, mon grand-père.'], 'Assieds-toi, écoute l’eau. Les Pokémon aussi viennent ici pour ça.') },
  { id: 'temoin-plateau', char: 'pl17', area: 'Plateau Cristallin', near: [412, 598], dir: 'down', script: step('reportage', 'reportage.plateau',
    ['Ici, les cristaux chantent quand le vent tourne. Chaque famille reconnaît sa note.', 'Dis-le dans ton reportage : il faut venir les écouter en silence.'], 'L’Arène ? On y grimpe, on y pousse, on s’y envole. Prends des forces avant d’y entrer.') },
  { id: 'temoin-gorges', char: 'pl48', area: 'Gorges Anciennes', near: [872, 598], dir: 'down', script: step('reportage', 'reportage.gorges',
    ['J’ai trouvé une empreinte au fond des Gorges. Trois doigts, et plus grande que moi !', 'Elle est vieille de plusieurs millions d’années. Enfin... j’espère.'], 'Les Gorges se sont creusées toutes seules, goutte après goutte. Ça rend patient.') },

  { id: 'chef-camp', char: 'pl40', area: 'Covalence', near: [412, 388], dir: 'down', script: giver('camp', 1, {
    offer: ['Trois de mes campeurs s’entraînent sur les routes : la Route 4, la Route 7 et la Route 10.', 'Va donc leur lancer un défi, ça les changera de moi. Si tu les bats tous les trois, je te donne de quoi soigner une équipe.'],
    wait: 'Route 4, Route 7 et Route 10. Bats les trois, dans l’ordre que tu veux !', done: 'Tous les trois ? Ils m’ont dit que c’était serré. Ils mentent très mal.', thanks: 'Le feu de camp est toujours allumé pour toi.',
  }, [{ give: 'superpotion', count: 5 }, { give: 'revive', count: 2 }]) },

  { id: 'eleveuse', char: 'pl39', area: 'Covalence', near: [396, 370], dir: 'down', script: [
    { if: { flag: 'evoli.donne' }, then: lines('Évoli change selon ce qu’il vit avec toi : une pierre, l’heure, le lieu, ton affection... Ne te presse pas.'), else: [
      { if: { badges: 2 }, then: [...lines(['Deux Badges, déjà ? Alors tu sais t’occuper d’un Pokémon.', 'Cet Évoli attend quelqu’un comme toi. Prends-en soin !']), { mon: 'eevee', level: 15 }, { set: 'evoli.donne' }],
        else: lines('J’ai un Évoli qui cherche une famille. Je le confierai à quelqu’un d’expérimenté : reviens avec 2 Badges.') },
    ] },
  ] },

  { id: 'paleontologue', char: 'pl28', area: 'Gorges Anciennes', near: [890, 580], dir: 'down', script: giver('fossile', 1, {
    offer: ['J’ai là un fossile magnifique, mais il me manque deux choses pour le réveiller.', 'Une roche ambrée que ramasse l’ouvrier de la Route 10, et les réglages de la machine, que connaît le technicien d’Atome-Sud.'],
    wait: 'La roche ambrée : l’ouvrier de la Route 10. Les réglages : le technicien du Quartier Atome-Sud.',
    done: ['Tu as les deux ! Recule un peu, ça va faire du bruit...', 'Il est vivant ! Un Arkéapti ! Il te regarde déjà comme si tu étais sa mère. Il est à toi.'], thanks: 'Comment va le petit Arkéapti ? J’ai des millions d’années de questions à lui poser.',
  }, [{ mon: 'archen', level: 20 }]) },
  { id: 'ouvrier', char: 'pl38', area: 'Route 10', near: [828, 606], dir: 'down', script: step('fossile', 'fossile.roche', 'Une roche ambrée ? J’en ai plein les poches. Prends la plus jolie !', 'Je casse des cailloux toute la journée. Le soir, je les compte. J’en suis à douze mille.') },
  { id: 'technicien', char: 'pl27', area: 'Quartier Atome-Sud', near: [784, 598], dir: 'down', script: step('fossile', 'fossile.reglages', 'Les réglages pour réveiller un fossile ? Trois tours à gauche, un à droite, et on retient son souffle. Note bien !', 'Dans ce quartier, tout tourne à l’énergie du labo. Même les réverbères ont un diplôme.') },

  // --- Quetes secondaires, partie 2 ---
  { id: 'facteur', char: 'pl361', area: 'Collines Calcaires', near: [1072, 382], dir: 'down', script: giver('courrier', 1, {
    offer: ['Il me reste une lettre pour les Cimes d’Aurore, et la neige a eu raison de mes chaussures.', 'Elle est pour une dame qui n’a pas eu de nouvelles de son fils depuis l’hiver. Tu veux bien la porter ?'],
    wait: 'La lettre est pour la vieille dame des Cimes d’Aurore, tout au nord-ouest.', done: 'Elle a pleuré de joie ? Voilà pourquoi je fais ce métier. Prends ça, je l’ai trouvé sur la route.', thanks: 'Le courrier passe toujours, {joueur}. Toujours.',
  }, [{ give: 'sunstone' }, { give: 'maxpotion', count: 2 }]) },
  { id: 'vieille-dame', char: 'pl17', area: 'Cimes d’Aurore', near: [382, 240], dir: 'down', script: step('courrier', 'courrier.remis',
    ['Une lettre ? De mon fils ? Donne, donne vite !', 'Il va bien ! Il travaille dans une grande entreprise d’énergie, sous un cratère... Il dit qu’il ne peut pas en parler.'], 'La nuit, le ciel danse au-dessus des Cimes. On oublie le froid.') },

  { id: 'historienne', char: 'pl15', area: 'Valence', near: [880, 328], dir: 'down', script: giver('isotopia', 2, {
    offer: ['J’étudie Isotopia, la cité disparue. Personne ne sait pourquoi ses habitants sont partis.', 'L’archéologue des Ruines a relevé une inscription. Le vieux sage des Monts Métalliques est le dernier à savoir la lire.'],
    wait: 'D’abord l’inscription, aux Ruines d’Isotopia. Puis le sage, aux Monts Métalliques.',
    done: ['« Nous avons réveillé la lumière sous la montagne, et la lumière avait faim. »', 'Alors Isotopia avait trouvé la même énergie que la Team Atomic... Il faut que je publie tout ça. Merci, {joueur} !'], thanks: 'L’histoire se répète toujours, sauf quand quelqu’un l’a lue.',
  }, [{ give: 'dawnstone' }, { money: 8000 }]) },
  { id: 'archeologue', char: 'pl19', area: 'Ruines d’Isotopia', near: [1000, 488], dir: 'down', script: step('isotopia', 'isotopia.inscription', 'L’inscription ? La voilà, recopiée avec soin. Je n’en comprends pas un mot.', 'Ces murs n’ont pas brûlé, ils ont fondu. Je n’aime pas ça du tout.') },
  { id: 'sage', char: 'pl143', area: 'Monts Métalliques', near: [672, 202], dir: 'down', script: [
    { if: { all: [{ quest: 'isotopia', step: 1 }, { not: { flag: 'isotopia.traduction' } }] }, then: [...lines(['Cette écriture... Mon grand-père me l’a apprise.', 'Elle parle d’une lumière affamée, sous la montagne. Je t’écris la traduction. Ne la lis pas la nuit.']), { set: 'isotopia.traduction' }],
      else: lines('Le métal garde la mémoire de tous ceux qui l’ont forgé. Les vieilles écritures aussi.') },
  ] },

  { id: 'moniteur', char: 'pl30', area: 'Cimes d’Aurore', near: [366, 222], dir: 'down', script: giver('descente', 1, {
    offer: 'Tu viens par la Route 15 ? Mes deux élèves y traînent au lieu de s’entraîner. Bats-les tous les deux, ça leur remettra les idées au froid !',
    wait: 'Mes deux élèves sont sur la Route 15. Un grand et une rapide.', done: 'Ils sont revenus au pas de course. Bien joué ! Voilà une pierre que j’ai trouvée sous la neige.', thanks: 'La neige fraîche, c’est la meilleure. Tu verras, en hiver il y en a partout !',
  }, [{ give: 'shinystone' }, { give: 'fullheal', count: 3 }]) },

  // --- Habitants ---
  talk('hydrogene-papi', 'pl16', 'Bourg Hydrogène', [660, 528], ['Les Pokémon se promènent en dehors des hautes herbes, maintenant. Avance vers l’un d’eux et le combat commence.', 'Si l’un d’eux scintille, ne le laisse surtout pas filer !']),
  talk('hydrogene-maman', 'pl11', 'Bourg Hydrogène', [690, 528], 'Pense à passer au Centre Pokémon dans chaque ville. En cas de coup dur, tu te réveilleras dans le dernier que tu as visité.'),
  talk('atome-ingenieur', 'pl38', 'Quartier Atome-Sud', [788, 582], 'La Dorsale coupe Atomia en deux. Trois cols la traversent, et les gardes veulent voir 4 Badges. N’importe lesquels !'),
  talk('alluvial-mousse', 'pl44', 'Port Alluvial', [575, 628], 'Les quatre Arènes de ce côté de la Dorsale se font dans l’ordre que tu veux. Les Dresseurs s’adaptent à ton nombre de Badges.'),
  talk('alluvial-dame', 'pl12', 'Port Alluvial', [592, 622], 'Quand il pleut, les Pokémon Eau sortent bien plus souvent. Ne reste pas à l’abri !'),
  talk('cristallin-gamin', 'pl3', 'Plateau Cristallin', [395, 596], 'Les rochers de l’Arène, je les pousse dans ma tête avant de les pousser en vrai. Ça marche mieux.'),
  talk('covalence-couple', 'pl9', 'Covalence', [420, 372], 'Covalence, c’est le partage ! Tu peux échanger des Pokémon avec tes amis où que tu sois : approche-toi d’eux et parle-leur.'),
  talk('covalence-promeneuse', 'pl13', 'Covalence', [390, 390], 'En automne, les feuilles tombent sur toute la forêt. La saison change chaque jour, à minuit.'),
  talk('salins-pecheur', 'pl52', 'Marais Salins', [205, 378], 'Dans le Marais, la brume tombe d’un coup. Garde le sentier à l’œil.'),
  talk('metropole-cadre', 'pl34', 'Métropole', [640, 365], 'Métropole est le centre de tout : deux cols partent d’ici, au nord et à l’est. Et sous nos pieds, il y a tout un réseau.'),
  talk('metropole-idole', 'pl33', 'Métropole', [682, 368], 'Un autographe ? Bon, vite fait. Tu sais que ton premier Pokémon te suit partout ? C’est exactement comme mes fans.'),
  talk('metropole-enfant', 'pl7', 'Métropole', [650, 388], 'Mon frère dit qu’il y a des Pokémon dans les égouts. Mon frère sent mauvais, alors je le crois.'),
  talk('gorges-vieux', 'pl143', 'Gorges Anciennes', [888, 600], 'Dix minutes de jour, dix minutes de nuit. Certains Pokémon ne sortent que d’un côté.'),
  talk('valence-cycliste', 'pl37', 'Valence', [862, 328], 'Bienvenue de l’autre côté ! Ici les Pokémon sauvages sont plus forts, et les Dresseurs aussi.'),
  talk('calcaires-fermiere', 'pl40', 'Collines Calcaires', [1090, 380], 'Par grand soleil, mes cultures poussent toutes seules, et les Pokémon Feu et Plante sont de sortie.'),
  talk('calcaires-guide', 'pl14', 'Collines Calcaires', [1088, 364], 'La Ligue Pokémon est à l’est, au bout de la Route Victoire. Il faut les 8 Badges pour passer la porte.'),
  talk('alkali-baigneuse', 'pl46', 'Sources d’Alkali', [918, 230], 'L’eau des Sources est brûlante depuis que la Team Atomic a installé ses pompes. Avant, on pouvait y tremper un orteil.'),
  talk('metallique-forgeron', 'pl18', 'Monts Métalliques', [656, 198], 'Par ici, on descend à Sub-Atoma par la grotte. Emporte un Repousse si tu n’aimes pas les surprises.'),
  talk('aurore-skieuse', 'pl31', 'Cimes d’Aurore', [370, 240], 'Il neige souvent ici, et la neige gêne tous les Pokémon qui ne sont pas de type Glace. La grêle, ça pique !'),

  // --- Dresseurs, partie 1 ---
  foe('route1-ines', 'pl5', 'Route 1', [692, 450], 3),
  foe('route2-loic', 'pl52', 'Route 2', [630, 605]),
  foe('route2-sarah', 'pl51', 'Route 2', [618, 615], 4),
  foe('route3-hugo', 'pl4', 'Route 3', [720, 552], 4),
  foe('route3-paul', 'pl38', 'Route 3', [745, 572]),
  foe('route4-nathan', 'pl50', 'Route 4', [560, 520], 4),
  foe('route4-clara', 'pl12', 'Route 4', [470, 542]),
  foe('route5-yvon', 'pl19', 'Route 5', [352, 515], 4),
  foe('route5-maelle', 'pl63', 'Route 5', [374, 450]),
  foe('route6-bastien', 'pl39', 'Route 6', [345, 388], 3),
  foe('route7-lucie', 'pl51', 'Route 7', [470, 385], 4),
  foe('route7-armand', 'pl34', 'Route 7', [510, 386]),
  foe('route8-kevin', 'pl36', 'Route 8', [608, 394], 4),
  foe('route9-jade', 'pl48', 'Route 9', [505, 628], 4),
  foe('route9-ronan', 'pl54', 'Route 9', [545, 632]),
  foe('route10-simon', 'pl50', 'Route 10', [815, 608], 4),
  foe('route11-odile', 'pl13', 'Route 11', [245, 480], 4),
  foe('route11-gregoire', 'pl49', 'Route 11', [300, 555]),

  // --- Dresseurs, partie 2 ---
  foe('col-nord-marc', 'pl49', 'Col du Nord', [655, 260], 4),
  foe('col-gorges-lea', 'pl48', 'Col des Gorges', [990, 540], 4),
  foe('col-metropole-jules', 'pl36', 'Col de la Métropole', [825, 346], 4),
  foe('route12-adele', 'pl35', 'Route 12', [960, 350], 4),
  foe('route12-fabien', 'pl42', 'Route 12', [1015, 366]),
  foe('route13-noemie', 'pl63', 'Route 13', [892, 285], 4),
  foe('route14-igor', 'pl18', 'Route 14', [850, 190], 4),
  foe('route14-estelle', 'pl28', 'Route 14', [780, 178]),
  foe('route15-axel', 'pl30', 'Route 15', [560, 190], 4),
  foe('route15-flora', 'pl31', 'Route 15', [480, 208], 4),
  foe('route16-victor', 'pl19', 'Route 16', [1066, 428], 4),
  foe('route17-diane', 'pl12', 'Route 17', [882, 385], 4),
  foe('victoire-roxane', 'pl63', 'Route Victoire', [1175, 408], 4),
  foe('victoire-edgar', 'pl62', 'Route Victoire', [1125, 392], 4),
];
