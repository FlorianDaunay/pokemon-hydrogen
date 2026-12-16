import { describe, expect, it } from 'vitest';
import { assign, brandOf, buttonName, DEFAULTS, parse, resolve, resolvePad, translate, unassign } from '../src/input/controls.ts';

describe('commandes', () => {
  it('laisse passer les touches d’origine telles quelles', () => {
    for (const code of ['ArrowUp', 'KeyW', 'Enter', 'Space', 'KeyE', 'Escape', 'ShiftLeft', 'KeyB', 'KeyX']) expect(translate(DEFAULTS, code)).toBe('pass');
  });

  it('traduit une touche changée et avale celle qu’on a retirée', () => {
    let b = assign(DEFAULTS, 'ok', { key: 'KeyW' });
    expect(resolve(b, 'KeyW')).toBe('ok');
    expect(b.keys.up).toEqual(['ArrowUp']);
    expect(translate(b, 'KeyW')).toBe('ok');
    b = assign(b, 'run', { key: 'KeyR' });
    expect(translate(b, 'KeyR')).toBe('run');
    b = unassign(b, 'bike', { key: 'KeyB' });
    expect(translate(b, 'KeyB')).toBe('drop');
    expect(DEFAULTS.keys.up).toEqual(['ArrowUp', 'KeyW']); // les reglages d'origine ne bougent pas
  });

  it('un bouton de manette ne sert qu’à une action', () => {
    const b = assign(DEFAULTS, 'run', { pad: 0 });
    expect(resolvePad(b, 0)).toEqual(['run']);
    expect(b.pad.ok).toEqual([]);
    expect(resolvePad(DEFAULTS, 9)).toEqual(['back']);
  });

  it('relit des réglages abîmés sans rien perdre', () => {
    expect(parse(null)).toEqual(DEFAULTS);
    expect(parse('pas du json')).toEqual(DEFAULTS);
    const b = parse(JSON.stringify({ keys: { ok: ['KeyJ'], up: 'oops' }, pad: { bike: [99], run: [5] } }));
    expect(b.keys.ok).toEqual(['KeyJ']);
    expect(b.keys.up).toEqual(DEFAULTS.keys.up);
    expect(b.pad.bike).toEqual(DEFAULTS.pad.bike);
    expect(b.pad.run).toEqual([5]);
  });

  it('nomme les boutons selon la manette', () => {
    expect(brandOf('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)')).toBe('xbox');
    expect(brandOf('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')).toBe('playstation');
    expect(brandOf('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)')).toBe('nintendo');
    expect(buttonName(0, 'playstation')).toBe('Croix');
    expect(buttonName(0, 'nintendo')).toBe('B');
    expect(buttonName(9, 'xbox')).toBe('Menu');
  });
});
