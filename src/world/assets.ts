/** Pack de graphismes : un index puis les fichiers bout a bout (voir tools/rom/build-pack.ts). */
import * as THREE from 'three';

export interface BuildingMesh { texture: string; size: [number, number]; alpha: number; repeat: [boolean, boolean]; flip: [boolean, boolean]; pos: number[]; uv: number[]; color: number[] }
export interface CharInfo { name: string; w: number; h: number; frames: number }

export class Pack {
  private index: Record<string, [number, number]>;
  private base: number;
  private textures = new Map<string, Promise<THREE.Texture>>();
  private urls = new Map<string, string>();
  chars: Record<string, CharInfo> = {};
  /** Pixels vides sous chaque sprite de combat. */
  pads: Record<string, number> = {};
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
    pack.chars = JSON.parse(new TextDecoder().decode(pack.bytes('char/index.json')));
    if (pack.has('battle/pads.json')) pack.pads = JSON.parse(new TextDecoder().decode(pack.bytes('battle/pads.json')));
    return pack;
  }

  /** Pack trop ancien pour cette version du jeu : il faut importer le nouveau. */
  get outdated(): boolean { return !this.has('sol/pierre-grotte.png'); }

  has(path: string): boolean { return path in this.index; }

  bytes(path: string): Uint8Array<ArrayBuffer> {
    const e = this.index[path];
    if (!e) throw new Error(`Graphisme absent : ${path}`);
    return new Uint8Array(this.data, this.base + e[0], e[1]);
  }

  /** Adresse utilisable dans une balise img. */
  url(path: string): string {
    let u = this.urls.get(path);
    if (!u) this.urls.set(path, u = URL.createObjectURL(new Blob([this.bytes(path)], { type: 'image/png' })));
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
