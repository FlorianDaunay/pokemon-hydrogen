import { describe, expect, it } from 'vitest';
import table from '../content/music.json';
import trainers from '../content/trainers.json';
import { allTracks, eventTrack, placeTrack, type Moment } from '../src/audio/soundtrack.ts';
import { decodeWave, Player, type Region, type Song } from '../src/audio/synth.ts';
import { areaAt, KINDS, MAPS } from '../src/game/places.ts';
import { World } from '../src/world/map.ts';

const SR = 32000;
const square: Region = { low: 0, high: 127, kind: 'pulse', wave: 3, base: 60, adsr: [127, 127, 127, 127], pan: 64 };
const song = (seq: number[], more: Partial<Song> = {}): Song => ({ seq: Uint8Array.from(seq), volume: 127, instruments: { 0: [square] }, waves: {}, ...more });
const play = (s: Song, seconds: number) => {
  const p = new Player(s, SR), l = new Float32Array(SR * seconds), r = new Float32Array(l.length);
  for (let i = 0; i < l.length; i += 128) p.render(l.subarray(i, i + 128), r.subarray(i, i + 128), Math.min(128, l.length - i));
  return { p, l, r };
};
/** Frequence mesuree aux passages par zero. */
const pitch = (a: Float32Array, from: number, to: number) => { let n = 0; for (let i = from * SR + 1; i < to * SR; i++) if (a[i - 1] < 0 && a[i] >= 0) n++; return n / (to - from); };
const loud = (a: Float32Array, from: number, to: number) => Math.max(...a.subarray(from * SR, to * SR).map(Math.abs));

describe('synthétiseur', () => {
  it('joue la bonne note, pendant la bonne durée', () => {
    // Tempo 60 : un temps (48 ticks) dure une seconde. La 440 pendant un temps, puis silence.
    const { p, l } = play(song([0xe1, 60, 0, 69, 127, 48, 0xff]), 2);
    expect(Math.abs(pitch(l, 0.1, 0.9) - 440)).toBeLessThan(4);
    expect(loud(l, 0.1, 0.9)).toBeGreaterThan(0.2);
    expect(loud(l, 1.1, 2)).toBe(0);
    expect(p.ended).toBe(true);
  });
  it('transposition, inflexion et panoramique', () => {
    const { l, r } = play(song([0xe1, 60, 0, 0xc3, 0xf4, 0xc5, 2, 0xc4, 127, 0xc0, 0, 81, 127, 48, 0xff]), 1);
    expect(Math.abs(pitch(l, 0.1, 0.9) - 440 * 2 ** (2 / 12))).toBeLessThan(5);
    expect(loud(r, 0.1, 0.9)).toBe(0);
  });
  it('boucle sans fin, et suit les pistes et les appels', () => {
    // Piste 1 en 12 : appelle un motif puis revient au debut.
    const seq = [0xfe, 3, 0, 0x93, 1, 12, 0, 0, 0xe1, 120, 0, 0xff, 0x95, 20, 0, 0, 0x94, 12, 0, 0, 60, 100, 12, 0xfd];
    const { p, l } = play(song(seq), 5);
    expect(p.ended).toBe(false);
    expect(loud(l, 4, 5)).toBeGreaterThan(0.1);
  });
  it('boucles comptées', () => {
    const { p } = play(song([0xe1, 240, 0, 0xd4, 3, 60, 100, 48, 0xfc, 0xff]), 1);
    expect(p.ended).toBe(true);
    expect(play(song([0xe1, 240, 0, 0xd4, 0, 60, 100, 48, 0xfc, 0xff]), 3).p.ended).toBe(false);
  });
  it('une partition illisible s’arrête au lieu de bloquer', () => {
    expect(play(song([0x94, 0, 0, 0]), 1).p.ended).toBe(true);
    expect(play(song([]), 1).p.ended).toBe(true);
    expect(play(song([60, 100, 48, 0xff], { instruments: {} }), 2).p.ended).toBe(true);
  });
  it('décode les échantillons et leurs boucles', () => {
    const pcm = decodeWave(Uint8Array.from([0, 1, 0x80, 0x3e, 0, 0, 1, 0, 1, 0, 0, 0, 0, 64, 127, 64, 0, 0xc0, 0x81, 0xc0]));
    expect([pcm.rate, pcm.loop, pcm.data.length, pcm.data[2]]).toEqual([16000, 4, 8, 127 * 256]);
    const adpcm = decodeWave(Uint8Array.from([2, 0, 0x80, 0x3e, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0x77, 0x77, 0xff, 0xff]));
    expect([adpcm.loop, adpcm.data.length]).toEqual([-1, 8]);
    expect(adpcm.data[3]).toBeGreaterThan(adpcm.data[0]);
    expect(adpcm.data[7]).toBeLessThan(adpcm.data[3]);
  });
});

describe('choix des musiques', () => {
  const at = (more: Partial<Moment> = {}): Moment => ({ map: 'atomia', area: 'Bourg Hydrogène', night: false, surfing: false, battle: null, won: false, facing: null, evolving: false, trading: false, ...more });
  it('chaque ville, route et galerie a son morceau, sans nom mal écrit', () => {
    const named = new Set(Object.values(MAPS).filter(m => !m.exits && !m.sea).flatMap(m => Object.values(m.areaNames)));
    named.delete('Région d’Atomia');
    expect([...named].filter(n => !(n in table.places))).toEqual([]);
    expect(Object.keys(table.places).filter(n => !named.has(n))).toEqual([]);
  });
  it('chaque intérieur aussi', () => {
    for (const m of Object.values(MAPS)) if (m.exits) expect(placeTrack(table, at({ map: m.id, area: m.house ? areaAt(new World(m, KINDS), 0, 0) : '' })), m.id).not.toBeNull();
    expect(placeTrack(table, at({ map: 'centre@salins' }))).toBe('pl.PC_01');
  });
  it('jour et nuit, puis combat, puis victoire', () => {
    expect(placeTrack(table, at())).toBe('pl.TOWN01_D');
    expect(placeTrack(table, at({ night: true }))).toBe('pl.TOWN01_N');
    expect(placeTrack(table, at({ area: 'Région d’Atomia' }))).toBeNull();
    expect(eventTrack(table, at())).toBeNull();
    expect(eventTrack(table, at({ facing: 'Gamin' }))).toBe('pl.EYE_KID');
    expect(eventTrack(table, at({ facing: 'Inconnu' }))).toBe('pl.EYE_BOY');
    expect(eventTrack(table, at({ facing: 'Champion', battle: 'leader' }))).toBe('pl.BA_GYM');
    expect(eventTrack(table, at({ battle: 'wild', won: true }))).toBe('pl.WINPOKE');
  });
  it('la Team Atomic a ses musiques : repérage, combat, victoire, QG', () => {
    expect(eventTrack(table, at({ facing: 'Sbire Atomic' }))).toBe('pl.EYE_GINGA');
    expect(eventTrack(table, at({ facing: 'Boss Atomic' }))).toBe('pl.THE_AKAGI');
    expect(eventTrack(table, at({ facing: 'Sbire Atomic', battle: 'trainer' }))).toBe('ss.GS_VS_ROCKET');
    expect(eventTrack(table, at({ facing: 'Capitaine Atomic', battle: 'trainer' }))).toBe('pl.BA_GINGA3');
    expect(eventTrack(table, at({ facing: 'Boss Atomic', battle: 'trainer', won: true }))).toBe('pl.WINAKAGI');
    expect(eventTrack(table, at({ facing: 'Gamin', battle: 'trainer' }))).toBe('pl.BA_TRAIN');
    for (const map of ['qg', 'qg/1']) expect(placeTrack(table, at({ map }))).toBe('pl.D_AGITO');
    // Pack d'avant ces morceaux : la musique commune, pas le silence.
    const old = (id: string) => !/GINGA|AKAGI|ROCKET|AGITO/.test(id);
    expect(eventTrack(table, at({ facing: 'Sbire Atomic', battle: 'trainer' }), old)).toBe('pl.BA_TRAIN');
    expect(eventTrack(table, at({ facing: 'Boss Atomic' }), old)).toBe('pl.EYE_BOY');
    expect(placeTrack(table, at({ map: 'qg', area: 'Métropole' }), old)).toBe('pl.CITY01_D');
    const classes = new Set(Object.values(trainers).map(t => t.class));
    for (const c of [...Object.keys(table.classBattle), ...Object.keys(table.classVictory)]) expect(classes, c).toContain(c);
  });
  it('la liste du pack est complète et bien écrite', () => {
    const all = allTracks(table);
    expect(all).toContain('pl.TOWN01_N');
    for (const id of all) expect(id).toMatch(/^(pl|ss)\.[A-Z0-9_]+$/);
  });
});
