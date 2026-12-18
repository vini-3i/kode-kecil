import * as THREE from 'three';
import { BIKES, GameState, Obstacle } from './physics';

/** Cores de moto da garagem. */
export const BIKE_COLORS = [
  { name: 'Vermelha', hex: 0xe63946 },
  { name: 'Azul', hex: 0x2563eb },
  { name: 'Verde', hex: 0x16a34a },
  { name: 'Amarela', hex: 0xfacc15 },
  { name: 'Roxa', hex: 0x9333ea },
  { name: 'Preta', hex: 0x1f2937 },
];

const SLOT = 16; // comprimento de cada trecho da cidade
const SLOTS = 12; // trechos reciclados (SLOT * SLOTS = 192 m)
const DASHES = 16;
const DASH_GAP = 11.2;
const CARS = 10;
const CITY_CYCLE = 2200; // metros para um ciclo dia → noite

/* ---------- utilidades de geometria (sem texturas: tudo com cor por vértice) ---------- */

type Piece = { g: THREE.BufferGeometry; c: number };

const bx = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, rx = 0): Piece => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  g.translate(x, y, z);
  return { g, c };
};
const cyl = (r: number, h: number, x: number, y: number, z: number, c: number, seg = 8): Piece => {
  const g = new THREE.CylinderGeometry(r, r, h, seg);
  g.translate(x, y, z);
  return { g, c };
};
const ball = (r: number, x: number, y: number, z: number, c: number): Piece => {
  const g = new THREE.SphereGeometry(r, 7, 5);
  g.translate(x, y, z);
  return { g, c };
};

/** Junta várias peças numa só geometria (1 draw call) com a cor de cada uma nos vértices. */
function merge(pieces: Piece[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color();
  for (const p of pieces) {
    const base = pos.length / 3;
    const gp = p.g.attributes.position.array;
    const gn = p.g.attributes.normal.array;
    c.setHex(p.c);
    for (let i = 0; i < gp.length; i++) {
      pos.push(gp[i]);
      nor.push(gn[i]);
    }
    for (let i = 0; i < gp.length / 3; i++) col.push(c.r, c.g, c.b);
    if (p.g.index) for (let i = 0; i < p.g.index.count; i++) idx.push(base + p.g.index.array[i]);
    else for (let i = 0; i < gp.length / 3; i++) idx.push(base + i);
    p.g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

const lambert = (color: number) => new THREE.MeshLambertMaterial({ color });
const vcol = () => new THREE.MeshLambertMaterial({ vertexColors: true });
const basic = (color: number, fog = true) => new THREE.MeshBasicMaterial({ color, fog });
let polyOff = true; // modo mínimo desliga polygonOffset
const flat = (color: number, offset = -2) =>
  new THREE.MeshBasicMaterial({ color, polygonOffset: polyOff, polygonOffsetFactor: offset, polygonOffsetUnits: offset });

function plane(w: number, d: number, m: THREE.Material, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  return mesh;
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- cidade ---------- */

/** Janelas das duas faces voltadas para a rua; a luz de cada janela vai na cor do vértice. */
function windowsGeo(w: number, h: number, d: number, r: () => number) {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const cols = Math.max(2, Math.floor(d / 2.7));
  const floors = Math.max(1, Math.floor((h - 2.5) / 3.1));
  for (const side of [-1, 1]) {
    const x = side * (w / 2 + 0.03);
    for (let f = 0; f < floors; f++) {
      const y0 = 2.2 + f * 3.1;
      for (let c = 0; c < cols; c++) {
        const z0 = -d / 2 + (c + 0.5) * (d / cols) - 0.65;
        const k = pos.length / 3;
        pos.push(x, y0, z0, x, y0, z0 + 1.3, x, y0 + 1.6, z0 + 1.3, x, y0 + 1.6, z0);
        const v = r() < 0.55 ? 1 : 0.12;
        for (let i = 0; i < 4; i++) col.push(v, v, v);
        idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

const BODY_COLORS = [0xc8b6a6, 0xa3b1c2, 0xd9c5b2, 0x8fa3ad, 0xb7a3bd, 0xe0d6c5, 0x9fb6a1, 0xc98f7a, 0x7d8da1];

function makeBuildings(r: () => number) {
  const out: { body: THREE.BufferGeometry; win: THREE.BufferGeometry; mat: THREE.Material; w: number; d: number }[] = [];
  for (let i = 0; i < 9; i++) {
    const w = 6 + r() * 5;
    const h = 9 + r() * 30;
    const d = 9 + r() * 4;
    const roof = [bx(w, h, d, 0, h / 2, 0, 0xffffff)];
    roof.push(bx(w * 0.5, 1.4, d * 0.4, -w * 0.15, h + 0.7, d * 0.1, 0xb8bfc8)); // casa de máquinas
    if (r() > 0.5) roof.push(cyl(1.1, 2.2, w * 0.25, h + 1.1, -d * 0.2, 0xd6d0c4)); // caixa d'água
    if (r() > 0.6) roof.push(bx(w * 0.9, 0.5, d * 0.9, 0, h + 0.2, 0, 0xa8a29a)); // platibanda
    // térreo mais escuro (lojas)
    roof.push(bx(w + 0.06, 2.2, d + 0.06, 0, 1.1, 0, 0x4b5563));
    out.push({ body: merge(roof), win: windowsGeo(w, h, d, r), mat: lambert(0xffffff), w, d });
    (out[i].mat as THREE.MeshLambertMaterial).vertexColors = true;
    // cor do prédio: vira cor de vértice (branco * cor)
    const colAttr = out[i].body.attributes.color as THREE.BufferAttribute;
    const tint = new THREE.Color(BODY_COLORS[i % BODY_COLORS.length]);
    for (let v = 0; v < colAttr.count; v++) {
      const white = colAttr.getX(v) > 0.99 && colAttr.getY(v) > 0.99;
      if (white) colAttr.setXYZ(v, tint.r, tint.g, tint.b);
    }
  }
  return out;
}

function makeTree() {
  return merge([cyl(0.12, 1.6, 0, 0.8, 0, 0x6b4f3a, 6), ball(1.0, 0, 2.4, 0, 0x3f8f4a), ball(0.75, 0.3, 3.1, 0.1, 0x4aa355)]);
}

function makeLamp(side: number) {
  return merge([
    cyl(0.07, 5, 0, 2.5, 0, 0x4b5563, 6),
    bx(1.2, 0.08, 0.1, -side * 0.55, 5, 0, 0x4b5563),
    bx(0.35, 0.12, 0.28, -side * 1.1, 4.94, 0, 0xfff1b8),
  ]);
}

function makeZebra() {
  const parts: Piece[] = [];
  for (const z of [-5.2, 5.2]) for (let i = 0; i < 9; i++) parts.push(bx(0.55, 0.01, 2.4, -3.6 + i * 0.9, 0.03, z, 0xf2f2f2));
  return merge(parts);
}

function makeLightPost(side: number) {
  return merge([
    cyl(0.08, 4.4, 0, 2.2, 0, 0x374151, 6),
    bx(1.6, 0.1, 0.1, -side * 0.8, 4.3, 0, 0x374151),
    bx(0.3, 0.9, 0.3, -side * 1.5, 4.1, 0, 0x111827),
    bx(0.22, 0.22, 0.05, -side * 1.5, 3.85, 0.16, 0x22c55e),
    bx(0.22, 0.22, 0.05, -side * 1.5, 4.15, 0.16, 0x7f1d1d),
  ]);
}

/* ---------- motos ---------- */

type Style = (typeof BIKES)[number]['style'];
const STYLE: Record<Style, { rr: number; fr: number; wb: number; rw: number; fw: number }> = {
  street: { rr: 0.33, fr: 0.33, wb: 1.35, rw: 0.17, fw: 0.14 },
  trail: { rr: 0.38, fr: 0.4, wb: 1.45, rw: 0.15, fw: 0.12 },
  sport: { rr: 0.34, fr: 0.33, wb: 1.3, rw: 0.22, fw: 0.15 },
  custom: { rr: 0.34, fr: 0.34, wb: 1.6, rw: 0.3, fw: 0.14 },
};

function wheel(r: number, width: number, tire: THREE.Material, rim: THREE.Material) {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, width, 18), tire);
  t.rotation.z = Math.PI / 2;
  const h = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, width + 0.02, 12), rim);
  h.rotation.z = Math.PI / 2;
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(width + 0.03, r * 1.5, 0.04), rim);
  g.add(t, h, spoke);
  return g;
}

function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.rotation.x = rx;
  return mesh;
}

function makeBike(color: number, style: Style) {
  const cfg = STYLE[style];
  const bike = new THREE.Group();
  const lean = new THREE.Group();
  const pivot = new THREE.Group(); // origem = eixo traseiro: a moto gira em volta dele ao empinar
  pivot.position.set(0, cfg.rr, 0.62);
  bike.add(lean);
  lean.add(pivot);

  const paint = lambert(color);
  const dark = lambert(0x15171c);
  const metal = lambert(0x9aa4b2);
  const chrome = lambert(0xdfe5ec);
  const light = basic(0xfff4c2, false);
  const tire = style === 'trail' ? lambert(0x2a2d33) : dark;

  const rearWheel = wheel(cfg.rr, cfg.rw, tire, metal);
  const frontWheel = wheel(cfg.fr, cfg.fw, tire, metal);
  frontWheel.position.set(0, cfg.fr - cfg.rr, -cfg.wb);
  pivot.add(rearWheel, frontWheel);

  const forkLen = style === 'trail' ? 1.0 : style === 'custom' ? 1.1 : 0.8;
  const rake = style === 'custom' ? -0.5 : style === 'sport' ? -0.4 : -0.32;
  const fx = -cfg.wb + 0.15;
  pivot.add(box(0.16, 0.18, cfg.wb - 0.35, dark, 0, 0.18, -cfg.wb / 2));
  const fork = box(0.07, forkLen, 0.07, metal, 0, forkLen / 2 - 0.1 + (cfg.fr - cfg.rr), fx, rake);
  pivot.add(fork);

  const tank = style === 'custom' ? box(0.4, 0.3, 0.7, paint, 0, 0.55, -0.55) : box(0.3, 0.26, 0.58, paint, 0, 0.46, -0.5);
  pivot.add(tank);
  const seatY = style === 'trail' ? 0.56 : style === 'custom' ? 0.42 : 0.4;
  pivot.add(box(0.28, 0.1, 0.62, dark, 0, seatY, 0.14));
  pivot.add(box(0.2, 0.14, 0.3, paint, 0, seatY + 0.1, 0.52)); // rabeta

  const pipeY = style === 'trail' ? 0.4 : 0.12;
  for (const sx of style === 'custom' ? [-1, 1] : [1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.85, 8), style === 'custom' ? chrome : metal);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(0.17 * sx, pipeY, 0.38);
    pivot.add(pipe);
  }

  // guidão e farol
  const barY = style === 'custom' ? 1.05 : style === 'trail' ? 1.0 : style === 'sport' ? 0.78 : 0.82;
  const barW = style === 'trail' ? 0.9 : style === 'custom' ? 0.85 : 0.7;
  pivot.add(box(barW, 0.05, 0.05, dark, 0, barY, fx + 0.1));
  const head = new THREE.Mesh(new THREE.SphereGeometry(style === 'custom' ? 0.14 : 0.1, 10, 8), light);
  head.position.set(0, barY - 0.1, fx - 0.1);
  pivot.add(head);
  pivot.add(box(0.14, 0.05, 0.06, basic(0xff2a2a, false), 0, seatY + 0.1, 0.7));

  if (style === 'sport') {
    pivot.add(box(0.46, 0.4, 0.8, paint, 0, 0.55, fx + 0.35, -0.35)); // carenagem
    pivot.add(box(0.3, 0.3, 0.05, lambert(0x4aa3d8), 0, 0.86, fx + 0.1, 0.5)); // bolha
    pivot.add(box(0.5, 0.3, 0.7, dark, 0, 0.3, -0.15)); // motor
  } else if (style === 'trail') {
    pivot.add(box(0.2, 0.05, 0.6, paint, 0, 0.98 - 0.25, fx - 0.05, -0.25)); // paralama alto
    pivot.add(box(0.22, 0.05, 0.5, paint, 0, 0.7, 0.62, 0.2)); // paralama traseiro
    pivot.add(box(0.4, 0.3, 0.5, dark, 0, 0.3, -0.2)); // motor
  } else if (style === 'custom') {
    pivot.add(box(0.5, 0.35, 0.8, dark, 0, 0.3, -0.3)); // motor V
    pivot.add(box(0.2, 0.05, 0.6, chrome, 0, 0.62, 0.62, 0.05)); // paralama
    pivot.add(box(0.5, 0.06, 0.2, dark, 0, seatY + 0.18, 0.62)); // encosto
  } else {
    pivot.add(box(0.36, 0.28, 0.5, dark, 0, 0.3, -0.3)); // motor
  }

  // chama do nitro
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.9, 8), basic(0x60a5fa, false));
  flame.rotation.x = -Math.PI / 2;
  flame.position.set(0.17, pipeY, 1.1);
  flame.visible = false;
  pivot.add(flame);

  // piloto
  const rider = new THREE.Group();
  rider.position.set(0, seatY + 0.1, 0.2);
  const suit = lambert(0x222831);
  const jacket = lambert(0xf8fafc);
  const torso = box(0.34, 0.52, 0.24, jacket, 0, 0.42, -0.1, -0.35);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), paint);
  helmet.position.set(0, 0.86, -0.3);
  const visor = box(0.2, 0.07, 0.1, basic(0x101418, false), 0, 0.88, -0.44);
  const legL = box(0.12, 0.5, 0.14, suit, -0.17, 0.05, -0.05, 0.5);
  const legR = box(0.12, 0.5, 0.14, suit, 0.17, 0.05, -0.05, 0.5);
  const armL = box(0.1, 0.1, 0.62, jacket, -0.28, 0.5, -0.55);
  const armR = box(0.1, 0.1, 0.62, jacket, 0.28, 0.5, -0.55);
  rider.add(torso, helmet, visor, legL, legR, armL, armR);
  pivot.add(rider);

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.4), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.03, 0);
  bike.add(shadow);

  return { bike, lean, pivot, rider, rearWheel, frontWheel, paint, flame, rr: cfg.rr, riderY: seatY + 0.1 };
}

/* ---------- trânsito ---------- */

const carDetails = () =>
  merge([
    bx(0.9, 0.34, 0.56, 0, 1.1, 0.05, 0x1c2733),
    bx(0.84, 0.06, 0.5, 0, 1.31, 0.05, 0xcfd8e3),
    ...[-0.5, 0.5].flatMap((x) => [-0.32, 0.32].map((z) => bx(0.2, 0.6, 0.6, x, 0.3, z, 0x111111))),
    bx(0.22, 0.12, 0.04, -0.32, 0.7, 0.51, 0xff2222),
    bx(0.22, 0.12, 0.04, 0.32, 0.7, 0.51, 0xff2222),
    bx(0.9, 0.1, 0.03, 0, 0.45, 0.51, 0x2b2f36),
  ]);

const KIND_H = { car: 1, van: 1.25, truck: 1.55, bus: 1.9 } as const;

/* ---------- ciclo dia / noite ---------- */

type Key = {
  t: number; sky: number; hor: number; fog: number; hS: number; hG: number; hI: number;
  sunC: number; sunI: number; win: number; n: number; sunY: number; sunB: number; cloud: number;
};
const DAY: Omit<Key, 't'> = { sky: 0x4d8fd6, hor: 0xcfe6f7, fog: 0xa9d1f5, hS: 0xe8f3ff, hG: 0x4a5568, hI: 0.95, sunC: 0xfff1d6, sunI: 0.9, win: 0x3d5a80, n: 0, sunY: 60, sunB: 0xfff3b0, cloud: 0xffffff };
const KEYS: Key[] = [
  { t: 0, ...DAY },
  { t: 0.3, ...DAY },
  { t: 0.5, sky: 0x4a5a9c, hor: 0xf7a56b, fog: 0xf0b08a, hS: 0xffd9b0, hG: 0x5a4a55, hI: 0.7, sunC: 0xff9a55, sunI: 0.8, win: 0x7a6a6a, n: 0.25, sunY: 16, sunB: 0xff8a3d, cloud: 0xffc9a0 },
  { t: 0.64, sky: 0x070b1c, hor: 0x1b2748, fog: 0x131b33, hS: 0x7088cc, hG: 0x1b1f33, hI: 0.45, sunC: 0x8fa5ff, sunI: 0.3, win: 0xffd27a, n: 1, sunY: 70, sunB: 0xe6ecff, cloud: 0x4a5578 },
  { t: 0.88, sky: 0x070b1c, hor: 0x1b2748, fog: 0x131b33, hS: 0x7088cc, hG: 0x1b1f33, hI: 0.45, sunC: 0x8fa5ff, sunI: 0.3, win: 0xffd27a, n: 1, sunY: 70, sunB: 0xe6ecff, cloud: 0x4a5578 },
  { t: 1, ...DAY },
];
const NUM = ['hI', 'sunI', 'n', 'sunY'] as const;
const COL = ['sky', 'hor', 'fog', 'hS', 'hG', 'sunC', 'win', 'sunB', 'cloud'] as const;

export type World = ReturnType<typeof createWorld>;

/** Monta a cidade, a moto e os carros. `update` desenha o estado do jogo. */
/** mode 0 = completo, 1 = sem céu/estrelas/nuvens, 2 = mínimo (sem neblina nem polygonOffset). */
export function createWorld(bikeColor: number, aspect = 16 / 9, bikeIdx = 0, mode = 0) {
  polyOff = mode < 2;
  const spec = BIKES[bikeIdx] ?? BIKES[0];
  const r = rng(11);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x86bdf0);
  if (mode < 2) scene.fog = new THREE.Fog(0xa9d1f5, 30, 150);

  const hemi = new THREE.HemisphereLight(0xe8f3ff, 0x4a5568, 0.95);
  const sun = new THREE.DirectionalLight(0xfff1d6, 0.9);
  sun.position.set(-8, 14, 6);
  scene.add(hemi, sun);

  const camera = new THREE.PerspectiveCamera(58, aspect, 0.1, 260);
  camera.position.set(3.8, 2.2, 6.4);

  // céu: cúpula com degradê, sol/lua, nuvens e estrelas
  const dome = new THREE.Mesh(new THREE.SphereGeometry(235, 14, 10), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  const domeN = dome.geometry.attributes.position.count;
  dome.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(domeN * 3), 3));
  dome.renderOrder = -10;
  if (mode === 0) scene.add(dome);
  const sunBall = new THREE.Mesh(new THREE.SphereGeometry(9, 14, 10), basic(0xfff3b0, false));
  sunBall.position.set(-60, 55, -215);
  if (mode === 0) scene.add(sunBall);

  const starPos: number[] = [];
  for (let i = 0; i < 140; i++) {
    const a = r() * Math.PI * 2;
    const e = 0.15 + r() * 1.2;
    starPos.push(Math.cos(a) * Math.cos(e) * 220, Math.sin(e) * 220, -Math.abs(Math.sin(a) * Math.cos(e)) * 220);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  if (mode === 0) scene.add(new THREE.Points(starGeo, starMat));

  const cloudMat = basic(0xffffff, false);
  const cloudGeo = new THREE.SphereGeometry(1, 8, 6);
  const clouds: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const c = new THREE.Mesh(cloudGeo, cloudMat);
    c.scale.set(10 + r() * 10, 2 + r() * 1.5, 5 + r() * 4);
    c.position.set((r() - 0.5) * 260, 48 + r() * 25, -60 - r() * 150);
    clouds.push(c);
    if (mode === 0) scene.add(c);
  }

  // asfalto, calçadas laterais contínuas e chão
  const asphalt = lambert(0x3b3f47);
  scene.add(plane(8.4, 460, asphalt, 0, 0, -190));
  scene.add(plane(0.12, 460, flat(0xf5f5f5), -3.95, 0.02, -190));
  scene.add(plane(0.12, 460, flat(0xf5f5f5), 3.95, 0.02, -190));
  const groundMat = lambert(0x76808c);
  scene.add(plane(130, 460, groundMat, -73, -0.02, -190), plane(130, 460, groundMat, 73, -0.02, -190));

  // faixas tracejadas
  const dashMat = flat(0xf5f5f5);
  const dashes: THREE.Mesh[] = [];
  const dashGeo = new THREE.PlaneGeometry(0.16, 2.6);
  for (const x of [-1.2, 1.2]) {
    for (let i = 0; i < DASHES; i++) {
      const d = new THREE.Mesh(dashGeo, dashMat);
      d.rotation.x = -Math.PI / 2;
      d.position.set(x, 0.03, -i * DASH_GAP + 10);
      dashes.push(d);
      scene.add(d);
    }
  }

  // trechos da cidade: 3 prédios + 1 cruzamento, reciclados em anel
  const archs = makeBuildings(r);
  const winMat = new THREE.MeshBasicMaterial({ color: 0x3d5a80, vertexColors: true, side: mode < 2 ? THREE.DoubleSide : THREE.FrontSide });
  const treeGeo = makeTree();
  const treeMat = vcol();
  const lampGeo = [makeLamp(-1), makeLamp(1)];
  const lampMat = vcol();
  const walkGeo = new THREE.BoxGeometry(4.2, 0.22, SLOT);
  const walkMat = lambert(0xa8aeb7);
  const crossMat = flat(0x35393f, -1);
  const zebraGeo = makeZebra();
  const lightGeo = [makeLightPost(-1), makeLightPost(1)];
  const bodyMat = vcol();
  const zebraMat = new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: polyOff, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const slots: THREE.Group[] = [];
  for (let i = 0; i < SLOTS; i++) {
    const g = new THREE.Group();
    g.position.z = -i * SLOT + 24;
    if (i % 4 === 3) {
      g.add(plane(150, 12, crossMat, 0, 0.02, 0));
      g.add(new THREE.Mesh(zebraGeo, zebraMat));
      for (const side of [-1, 1]) {
        const p = new THREE.Mesh(lightGeo[side < 0 ? 0 : 1], vcol());
        p.position.set(side * 4.6, 0, -6.4);
        g.add(p);
      }
    } else {
      for (const side of [-1, 1]) {
        const a = archs[Math.floor(r() * archs.length)];
        const body = new THREE.Mesh(a.body, bodyMat);
        const win = new THREE.Mesh(a.win, winMat);
        const x = side * (8.5 + a.w / 2);
        body.position.set(x, 0, 0);
        win.position.set(x, 0, 0);
        const walk = new THREE.Mesh(walkGeo, walkMat);
        walk.position.set(side * 6.3, 0.11, 0);
        const tree = new THREE.Mesh(treeGeo, treeMat);
        tree.position.set(side * 5.0, 0, 3.5);
        const lamp = new THREE.Mesh(lampGeo[side < 0 ? 0 : 1], lampMat);
        lamp.position.set(side * 4.9, 0, -4);
        g.add(body, win, walk, tree, lamp);
      }
    }
    slots.push(g);
    scene.add(g);
  }

  // carros
  const carBody = new THREE.BoxGeometry(1, 0.62, 1);
  carBody.translate(0, 0.62, 0);
  const carDet = carDetails();
  const detMat = vcol();
  const cars = Array.from({ length: CARS }, () => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(carBody, lambert(0xffffff));
    g.add(body, new THREE.Mesh(carDet, detMat));
    g.visible = false;
    scene.add(g);
    return { group: g, body };
  });
  const carOf = new Map<number, number>();

  // moto
  const rig = makeBike(bikeColor, spec.style);
  scene.add(rig.bike);

  let lastX = 0;
  let spin = 0;
  let domeT = 99;
  let nightN = 0;
  const camPos = new THREE.Vector3(3.8, 2.2, 6.4);
  const look = new THREE.Vector3(0, 1, -5);
  const cur: any = { ...KEYS[0] };
  for (const k of COL) cur[k] = new THREE.Color(KEYS[0][k]);
  const tmpA = new THREE.Color();
  const tmpB = new THREE.Color();

  function applyTime(dist: number, force = false) {
    const p = ((dist / CITY_CYCLE) % 1 + 1) % 1;
    let i = 0;
    while (i < KEYS.length - 2 && p > KEYS[i + 1].t) i++;
    const a = KEYS[i];
    const b = KEYS[i + 1];
    const f = Math.max(0, Math.min(1, (p - a.t) / (b.t - a.t)));
    for (const k of NUM) cur[k] = a[k] + (b[k] - a[k]) * f;
    for (const k of COL) cur[k].copy(tmpA.setHex(a[k])).lerp(tmpB.setHex(b[k]), f);
    nightN = cur.n;
    (scene.background as THREE.Color).copy(cur.hor);
    if (scene.fog) (scene.fog as THREE.Fog).color.copy(cur.fog);
    hemi.color.copy(cur.hS);
    hemi.groundColor.copy(cur.hG);
    hemi.intensity = cur.hI;
    sun.color.copy(cur.sunC);
    sun.intensity = cur.sunI;
    winMat.color.copy(cur.win);
    (sunBall.material as THREE.MeshBasicMaterial).color.copy(cur.sunB);
    sunBall.position.y = cur.sunY;
    cloudMat.color.copy(cur.cloud);
    starMat.opacity = Math.max(0, (cur.n - 0.3) / 0.7);
    if (force || domeT > 0.3) {
      domeT = 0;
      const pos = dome.geometry.attributes.position as THREE.BufferAttribute;
      const col = dome.geometry.attributes.color as THREE.BufferAttribute;
      for (let v = 0; v < pos.count; v++) {
        const h = Math.max(0, Math.min(1, pos.getY(v) / 160));
        tmpA.copy(cur.hor).lerp(cur.sky, Math.pow(h, 0.6));
        col.setXYZ(v, tmpA.r, tmpA.g, tmpA.b);
      }
      col.needsUpdate = true;
    }
  }
  applyTime(0, true);

  function setBikeColor(hex: number) {
    rig.paint.color.setHex(hex);
  }

  function assignCars(obs: Obstacle[]) {
    const alive = new Set(obs.map((o) => o.id));
    for (const [id, idx] of carOf) {
      if (!alive.has(id)) {
        cars[idx].group.visible = false;
        carOf.delete(id);
      }
    }
    const used = new Set(carOf.values());
    for (const o of obs) {
      let idx = carOf.get(o.id);
      if (idx === undefined) {
        idx = cars.findIndex((_, i) => !used.has(i));
        if (idx < 0) continue;
        used.add(idx);
        carOf.set(o.id, idx);
        const c = cars[idx];
        (c.body.material as THREE.MeshLambertMaterial).color.setHex(o.kind === 'bus' ? 0xf2c230 : o.color);
        c.group.scale.set(o.wid, KIND_H[o.kind], o.len);
        c.group.visible = true;
      }
      cars[idx].group.position.set(o.x, 0, o.z);
    }
  }

  function update(s: GameState, dt: number) {
    const move = s.speed * dt;
    domeT += dt;
    applyTime(s.dist);
    for (const d of dashes) {
      d.position.z += move;
      if (d.position.z > 14) d.position.z -= DASHES * DASH_GAP;
    }
    for (const g of slots) {
      g.position.z += move;
      if (g.position.z > 24 + SLOT) g.position.z -= SLOTS * SLOT;
    }
    for (const c of clouds) {
      c.position.z += move * 0.12;
      if (c.position.z > 40) {
        c.position.z = -210;
        c.position.x = (r() - 0.5) * 260;
      }
    }
    assignCars(s.obstacles);

    const crashed = s.status === 'crashed';
    const ang = (s.angle * Math.PI) / 180;
    const vx = dt > 0 ? (s.x - lastX) / dt : 0;
    lastX = s.x;
    rig.bike.position.x = s.x;
    spin += (s.speed * dt) / 0.33;
    rig.rearWheel.rotation.x = -spin;
    rig.frontWheel.rotation.x = -spin;
    rig.rider.rotation.x = -ang * 0.22;
    rig.pivot.rotation.x = ang;
    rig.lean.rotation.z = Math.max(-0.4, Math.min(0.4, -vx * 0.07));
    rig.flame.visible = s.nitroOn && !crashed;
    if (rig.flame.visible) rig.flame.scale.set(1, 0.7 + Math.random() * 0.6, 1);

    if (crashed) {
      const t = s.crashT;
      rig.bike.position.y = Math.max(0, 5.2 * t - 5.5 * t * t);
      if (s.reason === 'cambalhota') {
        rig.pivot.rotation.x = ang + Math.min(t, 1.4) * 4.2;
      } else {
        rig.bike.rotation.z = Math.min(t, 1.4) * 5.5;
        rig.bike.position.x = s.x + Math.min(t, 1.2) * 0.9;
      }
      rig.rider.position.set(Math.min(t, 1.3) * 1.2, rig.riderY + Math.max(0, 6 * t - 6 * t * t), 0.2 - Math.min(t, 1.3) * 3);
      rig.rider.rotation.x = -t * 6;
    } else {
      rig.bike.position.y = 0;
      rig.bike.rotation.z = 0;
      rig.rider.position.set(0, rig.riderY, 0.2);
    }

    const shake = crashed ? 0 : (s.speed / 40) * 0.025 + (s.nitroOn ? 0.05 : 0);
    const tx = s.x * 0.6 + 3.7;
    const ty = 2.1 + ang * 0.7;
    const tz = 6.2 + ang * 0.8 + (s.nitroOn ? 0.8 : 0);
    camPos.x += (tx - camPos.x) * Math.min(1, 5 * dt);
    camPos.y += (ty - camPos.y) * Math.min(1, 4 * dt);
    camPos.z += (tz - camPos.z) * Math.min(1, 4 * dt);
    camera.position.set(camPos.x, camPos.y + (Math.random() - 0.5) * shake, camPos.z);
    look.set(s.x * 0.8, 0.9 + ang * 0.6, -5);
    camera.lookAt(look);
    camera.fov = 58 + (s.speed / 42) * 8 + (s.nitroOn ? 8 : 0);
    camera.updateProjectionMatrix();
  }

  function setAspect(a: number) {
    camera.aspect = a;
    camera.updateProjectionMatrix();
  }

  function reset(state: GameState) {
    carOf.clear();
    cars.forEach((c) => (c.group.visible = false));
    rig.bike.rotation.set(0, 0, 0);
    applyTime(state.dist, true);
    update(state, 0);
  }

  return { scene, camera, update, setAspect, setBikeColor, reset, isNight: () => nightN > 0.5 };
}
