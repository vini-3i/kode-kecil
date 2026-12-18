import * as THREE from 'three';
import { GameState, LANES, Obstacle } from './physics';

/** Cores de moto da garagem. */
export const BIKE_COLORS = [
  { name: 'Vermelha', hex: 0xe63946 },
  { name: 'Azul', hex: 0x2563eb },
  { name: 'Verde', hex: 0x16a34a },
  { name: 'Amarela', hex: 0xfacc15 },
  { name: 'Roxa', hex: 0x9333ea },
  { name: 'Preta', hex: 0x1f2937 },
];

const SPACING = 11.2; // distância entre faixas tracejadas
const DASHES = 16;
const BUILDINGS = 14; // por lado
const POLES = 8; // por lado
const CARS = 10;

const mat = (color: number) => new THREE.MeshLambertMaterial({ color });
const basic = (color: number) => new THREE.MeshBasicMaterial({ color, fog: false });

function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  return mesh;
}

function wheel(r: number, width: number, tire: THREE.Material, rim: THREE.Material) {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, width, 18), tire);
  t.rotation.z = Math.PI / 2;
  const h = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, width + 0.02, 12), rim);
  h.rotation.z = Math.PI / 2;
  g.add(t, h);
  // raios: uma barra que mostra o giro
  g.add(box(width + 0.03, r * 1.5, 0.04, rim));
  return g;
}

function makeBike(color: number) {
  const bike = new THREE.Group();
  const lean = new THREE.Group();
  const pivot = new THREE.Group(); // origem = eixo traseiro: a moto gira em volta dele ao empinar
  pivot.position.set(0, 0.33, 0.62);
  bike.add(lean);
  lean.add(pivot);

  const paint = mat(color);
  const dark = mat(0x15171c);
  const metal = mat(0x9aa4b2);
  const light = basic(0xfff4c2);

  const rearWheel = wheel(0.33, 0.17, dark, metal);
  const frontWheel = wheel(0.33, 0.14, dark, metal);
  frontWheel.position.set(0, 0, -1.35);
  const frontPivot = new THREE.Group(); // gira o garfo e a roda da frente
  pivot.add(rearWheel, frontWheel);

  // quadro, tanque, banco, escape, garfo, guidão, farol
  pivot.add(box(0.16, 0.18, 1.0, dark, 0, 0.18, -0.55));
  pivot.add(box(0.3, 0.26, 0.58, paint, 0, 0.46, -0.5));
  pivot.add(box(0.28, 0.1, 0.62, dark, 0, 0.4, 0.14));
  pivot.add(box(0.2, 0.14, 0.3, paint, 0, 0.5, 0.52)); // rabeta
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.8, 8), metal);
  pipe.rotation.x = Math.PI / 2;
  pipe.position.set(0.17, 0.12, 0.35);
  pivot.add(pipe);
  const fork = box(0.07, 0.8, 0.07, metal, 0, 0.38, -1.2);
  fork.rotation.x = -0.32;
  pivot.add(fork);
  pivot.add(box(0.74, 0.05, 0.05, dark, 0, 0.82, -1.1));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), light);
  head.position.set(0, 0.7, -1.28);
  pivot.add(head);
  pivot.add(box(0.14, 0.05, 0.06, basic(0xff2a2a), 0, 0.52, 0.7)); // lanterna
  void frontPivot;

  // piloto
  const rider = new THREE.Group();
  rider.position.set(0, 0.5, 0.2);
  const suit = mat(0x222831);
  const jacket = mat(0xf8fafc);
  const torso = box(0.34, 0.52, 0.24, jacket, 0, 0.42, -0.1);
  torso.rotation.x = -0.35;
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), paint);
  helmet.position.set(0, 0.86, -0.3);
  const visor = box(0.2, 0.07, 0.1, basic(0x101418), 0, 0.88, -0.44);
  const legL = box(0.12, 0.5, 0.14, suit, -0.17, 0.05, -0.05);
  const legR = box(0.12, 0.5, 0.14, suit, 0.17, 0.05, -0.05);
  legL.rotation.x = legR.rotation.x = 0.5;
  const armL = box(0.1, 0.1, 0.62, jacket, -0.28, 0.5, -0.55);
  const armR = box(0.1, 0.1, 0.62, jacket, 0.28, 0.5, -0.55);
  rider.add(torso, helmet, visor, legL, legR, armL, armR);
  pivot.add(rider);

  // sombra
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.4), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.02, 0);
  bike.add(shadow);

  return { bike, lean, pivot, rider, rearWheel, frontWheel, paint, helmet, shadow };
}

function makeCar() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1, 0.62, 1), mat(0xffffff));
  body.position.y = 0.62;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.5, 0.5), mat(0xdfe7ef));
  cabin.position.set(0, 1.1, 0.05);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.52), mat(0x1c2733));
  glass.position.set(0, 1.12, 0.05);
  const tire = mat(0x111111);
  const wheels = [[-0.5, -0.32], [0.5, -0.32], [-0.5, 0.32], [0.5, 0.32]].map(([x, z]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 12), tire);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.3, z);
    return w;
  });
  const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.04), basic(0xff2222));
  tail1.position.set(-0.32, 0.7, 0.5);
  const tail2 = tail1.clone();
  tail2.position.x = 0.32;
  g.add(body, glass, cabin, ...wheels, tail1, tail2);
  g.visible = false;
  return { group: g, body, cabin };
}

export type World = ReturnType<typeof createWorld>;

/** Monta a cidade, a moto e os carros. `update` desenha o estado do jogo. */
export function createWorld(bikeColor: number, aspect = 16 / 9) {
  const scene = new THREE.Scene();
  const sky = new THREE.Color(0x86bdf0);
  scene.background = sky;
  scene.fog = new THREE.Fog(0xa9d1f5, 35, 160);

  scene.add(new THREE.HemisphereLight(0xe8f3ff, 0x4a5568, 0.95));
  const sun = new THREE.DirectionalLight(0xfff1d6, 0.9);
  sun.position.set(-8, 14, 6);
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(58, aspect, 0.1, 260);
  camera.position.set(3.8, 2.2, 6.4);

  // sol bem distante
  const sunBall = new THREE.Mesh(new THREE.SphereGeometry(9, 16, 12), basic(0xfff3b0));
  sunBall.position.set(-60, 55, -210);
  scene.add(sunBall);

  // pista, calçadas e chão
  const road = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 420), mat(0x3b3f47));
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0, -170);
  scene.add(road);
  for (const s of [-1, 1]) {
    scene.add(box(0.2, 0.3, 420, mat(0xd1d5db), s * 4.3, 0.15, -170));
    scene.add(box(3.4, 0.2, 420, mat(0x9ca3af), s * 6.1, 0.1, -170));
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 420), mat(0x6b8f5e));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(s * 68, -0.02, -170);
    scene.add(ground);
  }

  // faixas tracejadas
  const dashMat = basic(0xf5f5f5);
  const dashes: THREE.Mesh[] = [];
  for (const x of [-1.2, 1.2]) {
    for (let i = 0; i < DASHES; i++) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 2.6), dashMat);
      d.rotation.x = -Math.PI / 2;
      d.position.set(x, 0.012, -i * SPACING + 10);
      dashes.push(d);
      scene.add(d);
    }
  }

  // prédios (reciclados quando saem da tela)
  const palette = [0xc8b6a6, 0xa3b1c2, 0xd9c5b2, 0x8fa3ad, 0xb7a3bd, 0xe0d6c5, 0x9fb6a1];
  const buildings: { mesh: THREE.Mesh; side: number; depth: number }[] = [];
  const bLen = BUILDINGS * 15;
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const side of [-1, 1]) {
    for (let i = 0; i < BUILDINGS; i++) {
      const w = 6 + r() * 5;
      const h = 8 + r() * 26;
      const depth = 9 + r() * 5;
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), mat(palette[Math.floor(r() * palette.length)]));
      b.position.set(side * (8 + w / 2 + r() * 2), h / 2, -i * 15 + 10);
      // faixa de janelas
      const win = box(w + 0.05, h * 0.62, depth * 0.2, mat(0x3d5a80), 0, h * 0.05, 0);
      b.add(win);
      scene.add(b);
      buildings.push({ mesh: b, side, depth });
    }
  }

  // postes
  const poles: THREE.Group[] = [];
  const poleMat = mat(0x4b5563);
  const lampMat = basic(0xfff1b8);
  for (const side of [-1, 1]) {
    for (let i = 0; i < POLES; i++) {
      const p = new THREE.Group();
      p.add(box(0.12, 5.2, 0.12, poleMat, 0, 2.6, 0));
      p.add(box(1.1, 0.1, 0.1, poleMat, -side * 0.5, 5.2, 0));
      p.add(box(0.3, 0.12, 0.3, lampMat, -side * 1.0, 5.12, 0));
      p.position.set(side * 5.6, 0, -i * 22 + 10);
      poles.push(p);
      scene.add(p);
    }
  }

  // carros
  const cars = Array.from({ length: CARS }, makeCar);
  cars.forEach((c) => scene.add(c.group));
  const carOf = new Map<number, number>(); // id do obstáculo -> índice do carro

  // moto
  const rig = makeBike(bikeColor);
  scene.add(rig.bike);

  let lastX = 0;
  let spin = 0;
  const camPos = new THREE.Vector3(3.8, 2.2, 6.4);
  const look = new THREE.Vector3(0, 1, -5);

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
        if (idx < 0) continue; // sem carro livre (raro)
        used.add(idx);
        carOf.set(o.id, idx);
        const c = cars[idx];
        (c.body.material as THREE.MeshLambertMaterial).color.setHex(o.color);
        c.group.scale.set(o.wid, o.kind === 'truck' ? 1.55 : o.kind === 'van' ? 1.25 : 1, o.len);
        c.group.visible = true;
      }
      cars[idx].group.position.set(o.x, 0, o.z);
    }
  }

  /** Desenha um quadro. `dt` em segundos. */
  function update(s: GameState, dt: number) {
    const move = s.speed * dt;
    for (const d of dashes) {
      d.position.z += move;
      if (d.position.z > 14) d.position.z -= DASHES * SPACING;
    }
    for (const b of buildings) {
      b.mesh.position.z += move;
      if (b.mesh.position.z > 22) b.mesh.position.z -= bLen;
    }
    for (const p of poles) {
      p.position.z += move;
      if (p.position.z > 18) p.position.z -= POLES * 22;
    }
    assignCars(s.obstacles);

    // moto
    const crashed = s.status === 'crashed';
    const ang = (s.angle * Math.PI) / 180;
    const vx = dt > 0 ? (s.x - lastX) / dt : 0;
    lastX = s.x;
    rig.bike.position.x = s.x;
    spin += (s.speed * dt) / 0.33;
    rig.rearWheel.rotation.x = -spin;
    rig.frontWheel.rotation.x = -spin;
    rig.rider.rotation.x = -ang * 0.22; // o piloto se joga para trás
    rig.pivot.rotation.x = ang;
    rig.lean.rotation.z = Math.max(-0.4, Math.min(0.4, -vx * 0.07));
    rig.shadow.scale.set(1 - Math.min(0.4, ang * 0.3), 1, 1);
    rig.shadow.position.z = 0.62 - Math.sin(ang) * 0.2;

    if (crashed) {
      const t = s.crashT;
      const arc = Math.max(0, 5.2 * t - 5.5 * t * t);
      rig.bike.position.y = arc;
      if (s.reason === 'cambalhota') {
        rig.pivot.rotation.x = ang + Math.min(t, 1.4) * 4.2;
      } else {
        rig.bike.rotation.z = Math.min(t, 1.4) * 5.5;
        rig.bike.position.x = s.x + Math.min(t, 1.2) * 0.9;
      }
      rig.rider.position.set(Math.min(t, 1.3) * 1.2, 0.5 + Math.max(0, 6 * t - 6 * t * t), 0.2 - Math.min(t, 1.3) * 3);
      rig.rider.rotation.x = -t * 6;
    } else {
      rig.bike.position.y = 0;
      rig.bike.rotation.z = 0;
      rig.rider.position.set(0, 0.5, 0.2);
    }

    // câmera: de lado e atrás, subindo um pouco quando a moto empina
    const shake = crashed ? 0 : (s.speed / 40) * 0.025;
    const tx = s.x * 0.6 + 3.7;
    const ty = 2.1 + ang * 0.7;
    const tz = 6.2 + ang * 0.8;
    camPos.x += (tx - camPos.x) * Math.min(1, 5 * dt);
    camPos.y += (ty - camPos.y) * Math.min(1, 4 * dt);
    camPos.z += (tz - camPos.z) * Math.min(1, 4 * dt);
    camera.position.set(camPos.x, camPos.y + (Math.random() - 0.5) * shake, camPos.z);
    look.set(s.x * 0.8, 0.9 + ang * 0.6, -5);
    camera.lookAt(look);
    camera.fov = 58 + (s.speed / 42) * 8; // sensação de velocidade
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
    update(state, 0);
  }

  return { scene, camera, update, setAspect, setBikeColor, reset, lanes: LANES };
}
