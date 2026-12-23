import { describe, expect, it } from 'vitest';
import { cleanCode, linkRoom, newCode } from '../src/net/salon.ts';

describe('salons', () => {
  it('donne des codes de 5 lettres sans I ni O', () => {
    for (let i = 0; i < 500; i++) expect(newCode()).toMatch(/^[A-HJ-NP-Z]{5}$/);
    expect(newCode(() => 0)).toBe('AAAAA');
    expect(newCode(() => 0.9999)).toBe('ZZZZZ');
  });

  it('accepte un code tape à la main', () => {
    expect(cleanCode(' abcde ')).toBe('ABCDE');
    expect(cleanCode('ab-cd e')).toBe('ABCDE');
    expect(cleanCode('éclair')).toBe('ECLAIR');
    expect(cleanCode('abc')).toBe('');
    expect(cleanCode('')).toBe('');
    expect(cleanCode('a'.repeat(20))).toHaveLength(12);
  });

  it('lit encore les anciens liens', () => {
    expect(linkRoom('#salon=amis', '')).toBe('amis');
    expect(linkRoom('', '?salon=QWXYZ')).toBe('QWXYZ');
    expect(linkRoom('#salon=a', '?salon=b')).toBe('a');
    expect(linkRoom('', '')).toBe('');
  });
});
