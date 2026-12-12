/** Lecture des modeles 3D NSBMD (terrain et batiments) et des fichiers de map Platine. */
import { dict } from './sprites.ts';

/** Triangles d'un materiau. Positions en unites DS (une case = 16), UV en texels. */
export interface Mesh { texture: string; palette: string; alpha: number; repeat: [boolean, boolean]; flip: [boolean, boolean]; pos: number[]; uv: number[]; color: number[] }

type Mat = number[]; // 3x4 par lignes
const ID: Mat = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
const mul = (a: Mat, b: Mat): Mat => {
  const o: Mat = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++)
    o.push(a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0));
  return o;
};

/** Nombre de parametres 32 bits de chaque commande du GPU. */
const PARAMS: Record<number, number> = { 0x10: 1, 0x12: 1, 0x13: 1, 0x14: 1, 0x16: 16, 0x17: 12, 0x18: 16, 0x19: 12, 0x1a: 9, 0x1b: 3, 0x1c: 3, 0x20: 1, 0x21: 1, 0x22: 1, 0x23: 2, 0x24: 1, 0x25: 1, 0x26: 1, 0x27: 1, 0x28: 1, 0x29: 1, 0x2a: 1, 0x2b: 1, 0x30: 1, 0x31: 1, 0x32: 1, 0x33: 1, 0x34: 32, 0x40: 1 };

const s16 = (v: number) => (v << 16) >> 16;
const s10 = (v: number) => (v << 22) >> 22;

export function readModel(b: Buffer): Mesh[] {
  const mdl0 = b.readUInt32LE(16);
  if (b.toString('latin1', mdl0, mdl0 + 4) !== 'MDL0') throw new Error('Bloc MDL0 absent');
  const m = mdl0 + b.readUInt32LE(dict(b, mdl0 + 8)[0].at);
  const matSet = m + b.readUInt32LE(m + 8), shpSet = m + b.readUInt32LE(m + 12);
  const posScale = b.readInt32LE(m + 0x1c) / 4096;

  const mats = dict(b, matSet + 4).map(({ at }) => {
    const d = matSet + b.readUInt32LE(at), tex = b.readUInt32LE(d + 0x14);
    return { texture: '', palette: '', alpha: ((b.readUInt32LE(d + 0x0c) >> 16) & 31) / 31, diffuse: b.readUInt16LE(d + 4) & 0x7fff,
      repeat: [!!(tex & 1 << 16), !!(tex & 1 << 17)] as [boolean, boolean], flip: [!!(tex & 1 << 18), !!(tex & 1 << 19)] as [boolean, boolean] };
  });
  for (const [ofs, key] of [[0, 'texture'], [2, 'palette']] as const)
    for (const { name, at } of dict(b, matSet + b.readUInt16LE(matSet + ofs))) {
      const list = matSet + b.readUInt16LE(at);
      for (let i = 0; i < b[at + 2]; i++) mats[b[list + i]][key] = name;
    }

  const nodes = dict(b, m + 0x40).map(({ at }) => nodeMatrix(b, m + 0x40 + b.readUInt32LE(at)));
  const shapes = dict(b, shpSet).map(({ at }) => {
    const d = shpSet + b.readUInt32LE(at);
    return b.subarray(d + b.readUInt32LE(d + 8), d + b.readUInt32LE(d + 8) + b.readUInt32LE(d + 12));
  });

  const stack: Mat[] = [], nodeMtx: Mat[] = [], out: Mesh[] = [];
  let cur = ID, scale = 1, mat = 0;
  for (let p = m + b.readUInt32LE(m + 4); ;) {
    const op = b[p++], flags = op >> 5;
    switch (op & 31) {
      case 0: break;
      case 1: return out;
      case 2: p += 2; break;
      case 3: cur = stack[b[p++]] ?? ID; break;
      case 4: mat = b[p++]; break;
      case 5: {
        const { texture, palette, alpha, repeat, flip, diffuse } = mats[mat];
        const mesh: Mesh = { texture, palette, alpha, repeat, flip, pos: [], uv: [], color: [] };
        runDisplayList(shapes[b[p++]], cur, stack, scale, diffuse, mesh);
        out.push(mesh);
        break;
      }
      case 6: {
        const node = b[p], parent = b[p + 1]; p += 3;
        const store = flags & 1 ? b[p++] : -1, restore = flags & 2 ? b[p++] : -1;
        const base = restore >= 0 ? stack[restore] ?? ID : parent === node ? ID : nodeMtx[parent] ?? ID;
        cur = nodeMtx[node] = mul(base, nodes[node]);
        if (store >= 0) stack[store] = cur;
        break;
      }
      case 7: case 8: p += 1 + (flags & 1) + (flags >> 1 & 1); break;
      case 9: p += 2 + b[p + 1] * 3; break;
      case 10: p += 8; break;
      case 11: scale = flags & 1 ? 1 : posScale; break;
      case 12: case 13: p += 2; break;
      default: throw new Error(`Commande SBC inconnue ${op.toString(16)}`);
    }
  }
}

function nodeMatrix(b: Buffer, p: number): Mat {
  const flag = b.readUInt16LE(p), f16 = (o: number) => b.readInt16LE(o) / 4096, f32 = (o: number) => b.readInt32LE(o) / 4096;
  const m = [...ID];
  const r0 = f16(p + 2);
  p += 4;
  if (!(flag & 1)) { m[3] = f32(p); m[7] = f32(p + 4); m[11] = f32(p + 8); p += 12; }
  if (!(flag & 2)) {
    if (flag & 8) { // rotation compacte autour d'un axe
      const piv = (flag >> 4) & 15, A = f16(p), B = f16(p + 2), row = Math.floor(piv / 3), col = piv % 3;
      const rs = [0, 1, 2].filter(i => i !== row), cs = [0, 1, 2].filter(i => i !== col);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) m[r * 4 + c] = 0;
      // La DS stocke ses matrices en vecteurs lignes : on transpose.
      m[col * 4 + row] = flag & 0x100 ? -1 : 1;
      m[cs[0] * 4 + rs[0]] = A; m[cs[1] * 4 + rs[0]] = B;
      m[cs[0] * 4 + rs[1]] = flag & 0x200 ? -B : B; m[cs[1] * 4 + rs[1]] = flag & 0x400 ? -A : A;
      p += 4;
    } else {
      const v = [r0, ...Array.from({ length: 8 }, (_, i) => f16(p + i * 2))];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) m[c * 4 + r] = v[r * 3 + c];
      p += 16;
    }
  }
  if (!(flag & 4)) for (let c = 0; c < 3; c++) { const s = f32(p + c * 4); for (let r = 0; r < 3; r++) m[r * 4 + c] *= s; }
  return m;
}

function runDisplayList(d: Buffer, start: Mat, stack: Mat[], scale: number, diffuse: number, out: Mesh): void {
  let mtx = start, x = 0, y = 0, z = 0, u = 0, v = 0, col = diffuse, prim = 0;
  let verts: { p: number[]; t: number[]; c: number[] }[] = [];
  const scaleXf = (a: Mat, s: number[]): Mat => a.map((n, i) => i % 4 === 3 ? n : n * s[i % 4]);
  const emit = () => {
    const X = x * scale, Y = y * scale, Z = z * scale;
    verts.push({
      p: [0, 1, 2].map(r => mtx[r * 4] * X + mtx[r * 4 + 1] * Y + mtx[r * 4 + 2] * Z + mtx[r * 4 + 3]),
      t: [u, v], c: [col & 31, (col >> 5) & 31, (col >> 10) & 31].map(n => n / 31),
    });
  };
  const flush = () => {
    const tri = (...ids: number[]) => ids.forEach(i => { out.pos.push(...verts[i].p); out.uv.push(...verts[i].t); out.color.push(...verts[i].c); });
    const n = verts.length;
    if (prim === 0) for (let i = 0; i + 2 < n; i += 3) tri(i, i + 1, i + 2);
    if (prim === 1) for (let i = 0; i + 3 < n; i += 4) tri(i, i + 1, i + 2, i, i + 2, i + 3);
    if (prim === 2) for (let i = 0; i + 2 < n; i++) i & 1 ? tri(i + 1, i, i + 2) : tri(i, i + 1, i + 2);
    if (prim === 3) for (let i = 0; i + 3 < n; i += 2) tri(i, i + 1, i + 3, i, i + 3, i + 2);
    verts = [];
  };
  for (let p = 0; p + 4 <= d.length;) {
    const ops = d.subarray(p, p + 4); p += 4;
    for (const op of ops) {
      const a = p; p += (PARAMS[op] ?? 0) * 4;
      if (p > d.length) return;
      const w = (PARAMS[op] ?? 0) ? d.readUInt32LE(a) : 0;
      const hi = w >>> 16;
      switch (op) {
        case 0x14: mtx = stack[w & 31] ?? ID; break;
        case 0x1b: mtx = scaleXf(mtx, [0, 4, 8].map(o => d.readInt32LE(a + o) / 4096)); break;
        case 0x20: col = w & 0x7fff; break;
        case 0x22: u = s16(w & 0xffff) / 16; v = s16(hi) / 16; break;
        case 0x23: x = s16(w & 0xffff) / 4096; y = s16(hi) / 4096; z = s16(d.readUInt32LE(a + 4) & 0xffff) / 4096; emit(); break;
        case 0x24: x = s10(w) / 64; y = s10(w >> 10) / 64; z = s10(w >> 20) / 64; emit(); break;
        case 0x25: x = s16(w & 0xffff) / 4096; y = s16(hi) / 4096; emit(); break;
        case 0x26: x = s16(w & 0xffff) / 4096; z = s16(hi) / 4096; emit(); break;
        case 0x27: y = s16(w & 0xffff) / 4096; z = s16(hi) / 4096; emit(); break;
        case 0x28: x += s10(w) / 4096; y += s10(w >> 10) / 4096; z += s10(w >> 20) / 4096; emit(); break;
        case 0x30: if (w & 0x8000) col = w & 0x7fff; break;
        case 0x40: flush(); prim = w & 3; break;
        case 0x41: flush(); break;
      }
    }
  }
  flush();
}

export interface LandBuilding { model: number; pos: [number, number, number] }
export interface Land { permissions: Uint16Array; buildings: LandBuilding[]; model: Buffer }

/** Fichier de land_data (Platine) : un bloc de 32x32 cases. */
export function readLand(b: Buffer): Land {
  const [perm, bld, mdl] = [0, 4, 8].map(o => b.readUInt32LE(o));
  const permissions = Uint16Array.from({ length: perm / 2 }, (_, i) => b.readUInt16LE(16 + i * 2));
  const buildings = Array.from({ length: bld / 48 }, (_, i): LandBuilding => {
    const p = 16 + perm + i * 48;
    return { model: b.readUInt32LE(p), pos: [4, 8, 12].map(o => b.readInt32LE(p + o) / 4096) as [number, number, number] };
  });
  return { permissions, buildings, model: b.subarray(16 + perm + bld, 16 + perm + bld + mdl) };
}
