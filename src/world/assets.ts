/** Pack de graphismes : un index puis les fichiers bout a bout (voir tools/rom/build-pack.ts). */
import * as THREE from 'three';
import { beacons } from './beacon.ts';
import { cast } from './cast.ts';
import { guess, levelOf, type PackLevel } from './packs.ts';
import { tints } from './teintes.ts';

export interface BuildingMesh { texture: string; size: [number, number]; alpha: number; repeat: [boolean, boolean]; flip: [boolean, boolean]; pos: number[]; uv: number[]; color: number[] }
export interface CharInfo { name: string; w: number; h: number; frames: number }

export class Pack {
  private index: Record<string, [number, number]>;
  private base: number;
  private textures = new Map<string, Promise<THREE.Texture>>();
  private urls = new Map<string, string>();
  chars: Record<string, CharInfo> = {};
  /** Images dessinees par le jeu, absentes du fichier (voir cast.ts). Calculees au premier besoin. */
  private made = new Map<string, () => string>();
  /** Pixels vides sous chaque sprite de combat. */
  pads: Record<string, number> = {};
  /** Numero de version (voir packs.ts). */
  version = 1;
  private data: ArrayBuffer;

  private constructor(data: ArrayBuffer) {
    this.data = data;
    const size = new DataView(data).getUint32(0, true);
    if (size > data.byteLength - 4) throw new Error('Fichier de graphismes invalide');
    this.index = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size)));
    this.base = 4 + size;
    const last = Math.max(...Object.values(this.index).map(([at, n]) => at + n));
    if (this.base + last > data.byteLength) throw new Error('Fichier de graphismes incomplet');
  }

  static async from(data: ArrayBuffer): Promise<Pack> {
    const pack = new Pack(data);
    pack.version = pack.has('data/pack.json') ? Number(JSON.parse(new TextDecoder().decode(pack.bytes('data/pack.json'))).version) : guess(p => pack.has(p));
    if (!Number.isInteger(pack.version)) throw new Error('Version du pack illisible');
    pack.chars = JSON.parse(new TextDecoder().decode(pack.bytes('char/index.json')));
    if (pack.has('battle/pads.json')) pack.pads = JSON.parse(new TextDecoder().decode(pack.bytes('battle/pads.json')));
    cast(pack);
    beacons(pack);
    await tints(pack);
    return pack;
  }

  /** Ajoute ou remplace un personnage dessine par le jeu. */
  put(char: string, info: CharInfo, draw: () => string): void {
    const path = `char/${char}.png`;
    this.chars[char] = info;
    this.made.set(path, draw);
    this.urls.delete(path);
    this.textures.delete(path);
  }

  /** Ajoute une image fabriquee par le jeu. */
  draw(path: string, url: string): void { this.made.set(path, () => url); }

  get level(): PackLevel { return levelOf(this.version); }
  /** Pack trop ancien pour cette version du jeu : il faut importer le nouveau. */
  get outdated(): boolean { return this.level === 'ancien'; }

  has(path: string): boolean { return this.made.has(path) || path in this.index; }

  bytes(path: string): Uint8Array<ArrayBuffer> {
    const e = this.index[path];
    if (!e) throw new Error(`Graphisme absent : ${path}`);
    return new Uint8Array(this.data, this.base + e[0], e[1]);
  }

  /** Adresse utilisable dans une balise img. */
  url(path: string): string {
    let u = this.urls.get(path);
    if (!u) this.urls.set(path, u = this.made.get(path)?.() ?? URL.createObjectURL(new Blob([this.bytes(path)], { type: 'image/png' })));
    return u;
  }

  texture(path: string): Promise<THREE.Texture> {
    let t = this.textures.get(path);
    if (!t) this.textures.set(path, t = new THREE.TextureLoader().loadAsync(this.url(path)).then(tex => {
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }));
    return t;
  }

  async model(dir: string): Promise<BuildingMesh[]> {
    const stream = new Blob([this.bytes(`${dir}/model.json`)]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).json();
  }
}
