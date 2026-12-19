import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** En developpement seulement : sert le pack local. Il n'est jamais copie dans le site publie. */
const localPack: Plugin = {
  name: 'pack-local',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/__pack', (_req, res) => {
      const f = 'packs/hydrogen.pack';
      if (!fs.existsSync(f)) { res.statusCode = 404; res.end(); return; }
      res.setHeader('content-type', 'application/octet-stream');
      fs.createReadStream(f).pipe(res);
    });
  },
};

/** Fichiers que l'editeur peut lire et ecrire. */
const EDITABLE = /^(trainers|champions|encounters|characters|music|quests|maps\/[a-z0-9-]+)\.json$/;
const COPIES = 'packs/copies';
const same = (f: string) => path.resolve(f).replaceAll('\\', '/').toLowerCase();
const saved = new Map<string, number>();

/**
 * En developpement seulement : l'editeur (/editeur.html) enregistre directement dans content/.
 * Les 30 versions precedentes de chaque fichier restent dans packs/copies/.
 */
const editor: Plugin = {
  name: 'editeur',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/__content', (req, res) => {
      const name = decodeURIComponent((req.url ?? '').split('?')[0].slice(1)), file = `content/${name}`;
      const reply = (status: number, text: string) => { res.statusCode = status; res.setHeader('content-type', 'application/json'); res.end(text); };
      // L'en-tete maison empeche un autre site ouvert dans le navigateur d'ecrire ici.
      if (!EDITABLE.test(name) || req.headers['x-editeur'] !== '1') return reply(403, '"fichier interdit"');
      if (!fs.existsSync(file)) return reply(404, '"fichier absent"');
      if (req.method === 'GET') return reply(200, fs.readFileSync(file, 'utf8'));
      if (req.method !== 'PUT') return reply(405, '"méthode interdite"');
      const parts: Buffer[] = [];
      req.on('data', (b: Buffer) => parts.push(b));
      req.on('end', () => {
        try {
          const text = Buffer.concat(parts).toString('utf8'), base = name.replace('/', '-').replace('.json', '');
          JSON.parse(text);
          fs.mkdirSync(COPIES, { recursive: true });
          fs.copyFileSync(file, `${COPIES}/${base}.${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}.json`);
          for (const f of fs.readdirSync(COPIES).filter(f => f.startsWith(`${base}.`)).sort().slice(0, -30)) fs.unlinkSync(`${COPIES}/${f}`);
          saved.set(same(file), Date.now());
          fs.writeFileSync(`${COPIES}/${base}.tmp`, text);
          fs.renameSync(`${COPIES}/${base}.tmp`, file);
          reply(200, 'true');
        } catch (e) { reply(500, JSON.stringify((e as Error).message)); }
      });
    });
  },
  // Le jeu ouvert a cote se recharge ; l'editeur, lui, garde son travail en cours.
  handleHotUpdate({ file, server }) {
    if (Date.now() - (saved.get(same(file)) ?? 0) > 5000) return;
    server.ws.send({ type: 'custom', event: 'hydrogen:contenu' });
    return [];
  },
};

// Le guide (/wiki/) et la page de Florian (/admin/, vide sans son jeton) sont publies avec le jeu ; l'editeur, non.
export default defineConfig({ base: './', plugins: [localPack, editor], build: { chunkSizeWarningLimit: 8000, rollupOptions: { input: { jeu: 'index.html', wiki: 'wiki/index.html', admin: 'admin/index.html' } } } });
