# 013 Musiques
Statut : **faite** | Modèle : opus

- `tools/rom/sound.ts` lit les archives SDAT et met dans le pack (`son/`) les partitions, instruments et échantillons des morceaux listés dans `content/music.json`. Environ 2,3 Mo pour 90 morceaux.
- `src/audio/synth.ts` les joue comme la DS, dans un AudioWorklet (`worklet.ts`). `soundtrack.ts` choisit le morceau, `music.ts` l'envoie.
- Changer une musique : modifier `content/music.json`, puis `node tools/rom/build-pack.ts`. `pl.` = Platine, `ss.` = SoulSilver, `*` = variante jour ou nuit.
- Réglage du volume : écran titre et panneau Options, gardé dans le navigateur (pas dans la sauvegarde).
- Absents : effets sonores et cris.
