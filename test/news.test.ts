/** Chat du salon et exploits annonces sans rien devoiler. */
import { describe, expect, it } from 'vitest';
import { createMon } from '../src/game/mons.ts';
import { newGame } from '../src/game/start.ts';
import { cleanChat, CHAT_MAX, featText, feats, readNews, tally } from '../src/net/news.ts';

const start = () => newGame({ name: 'Flo', look: 'pt-m', colors: {}, starter: 'shinx', spawn: 0 });

describe('nouvelles du salon', () => {
  it('un badge, un légendaire, la Ligue, un chromatique, un palier du Pokédex sont annoncés une fois', () => {
    const s = start(), before = tally(s);
    expect(feats(before, tally(s))).toEqual([]);
    s.badges.push('vol');
    s.flags['legende.raikou.pris'] = 1;
    s.flags['legende.entei.ko'] = 1;
    s.flags['ligue.victoires'] = 3;
    s.box.push(createMon({ species: 'zubat', level: 5, shiny: true }, { id: s.playerId, name: s.name }));
    // Un chromatique recu d'un ami n'est pas un exploit.
    s.box.push(createMon({ species: 'zubat', level: 5, shiny: true }, { id: 'ami', name: 'Ami' }));
    for (let i = 1; i <= 50; i++) s.dex[`espece${i}`] = 2;
    const after = tally(s), news = feats(before, after);
    expect(news.map(n => n.t === 'feat' && n.feat).sort()).toEqual(['badge', 'dex', 'league', 'legend', 'shiny']);
    expect(feats(after, tally(s))).toEqual([]);
  });
  it('les textes ne disent ni quelle arène, ni quel légendaire', () => {
    const all = [featText('Flo', 'badge', 3), featText('Flo', 'badge', 8), featText('Flo', 'legend', 1), featText('Flo', 'legend', 2), featText('Flo', 'league', 1), featText('Flo', 'shiny', 1), featText('Flo', 'dex', 100)];
    for (const t of all) { expect(t).toMatch(/^Flo /); expect(t).not.toMatch(/raikou|vol|roche|marya/i); }
    expect(featText('Flo', 'badge', 1)).toContain('1er badge');
  });
  it('un message reçu est vérifié et nettoyé', () => {
    expect(readNews({ t: 'chat', text: '  salut\n\ttoi  ' })).toEqual({ t: 'chat', text: 'salut toi' });
    expect(readNews({ t: 'chat', text: '   ' })).toBeNull();
    expect(readNews({ t: 'chat', text: 3 })).toBeNull();
    expect(readNews({ t: 'feat', feat: 'pirate', n: 1 })).toBeNull();
    expect(readNews({ t: 'feat', feat: 'badge', n: 1.5 })).toBeNull();
    expect(readNews({ t: 'feat', feat: 'badge', n: 2 })).toEqual({ t: 'feat', feat: 'badge', n: 2 });
    expect(readNews(null)).toBeNull();
    expect(cleanChat('x'.repeat(500))).toHaveLength(CHAT_MAX);
  });
});
