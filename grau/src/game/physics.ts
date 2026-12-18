/**
 * Regras do jogo (sem gráficos): equilíbrio da moto, velocidade, pontuação, trânsito e colisões.
 * Tudo aqui é puro e determinístico (semente fixa), por isso dá para testar sem celular.
 *
 * Eixos: a moto fica sempre em z = 0 olhando para -z; o mundo vem em sua direção.
 * O ângulo é a elevação da roda da frente, em graus (0 = roda no chão).
 */

export const LANES = [-2.4, 0, 2.4] as const;
export const MIN_SPEED = 10;
export const FLIP_ANGLE = 78;
export const ZONE_MIN = 32;
export const ZONE_MAX = 62;
export const WHEELIE_MIN = 12;

export type Kind = 'car' | 'van' | 'truck' | 'bus';

/** Características de cada moto: muda o jeito de empinar, acelerar e fazer curva. */
export type BikeSpec = {
  name: string;
  tag: string;
  style: 'street' | 'trail' | 'sport' | 'custom';
  unlock: number; // recorde necessário para liberar
  accel: number;
  top: number; // bônus de velocidade máxima (m/s)
  torque: number; // força de empinar
  weight: number; // multiplica a gravidade (quanto maior, mais difícil segurar o grau)
  brake: number;
  wobble: number;
  steer: number;
};

export const BIKES: BikeSpec[] = [
  { name: 'URBANA 160', tag: 'Equilibrada', style: 'street', unlock: 0, accel: 7, top: 0, torque: 150, weight: 1, brake: 190, wobble: 0.22, steer: 9 },
  { name: 'TRILHA 125', tag: 'Fácil de empinar', style: 'trail', unlock: 1500, accel: 6.5, top: -3, torque: 128, weight: 0.8, brake: 170, wobble: 0.1, steer: 9.5 },
  { name: 'ESPORTIVA 600', tag: 'Rápida e nervosa', style: 'sport', unlock: 4000, accel: 9.5, top: 5, torque: 178, weight: 1.15, brake: 215, wobble: 0.3, steer: 10.5 },
  { name: 'CUSTOM V2', tag: 'Pesada e potente', style: 'custom', unlock: 9000, accel: 6, top: 2, torque: 195, weight: 1.35, brake: 235, wobble: 0.16, steer: 7 },
];
export type Obstacle = {
  id: number;
  kind: Kind;
  x: number;
  z: number; // centro
  len: number;
  wid: number;
  speed: number;
  color: number;
  passed: boolean;
};

export type GameEvent = 'rente' | 'combo' | 'queda' | 'cambalhota';

export type GameState = {
  status: 'run' | 'crashed';
  reason: '' | 'colisao' | 'cambalhota';
  time: number;
  dist: number;
  speed: number;
  angle: number;
  angVel: number;
  x: number;
  lane: number;
  score: number;
  wheelieTime: number;
  groundT: number;
  mult: number;
  inWheelie: boolean;
  zone: boolean;
  bestWheelie: number;
  nearMisses: number;
  obstacles: Obstacle[];
  nextId: number;
  spawnIn: number;
  rng: number;
  crashT: number;
  events: GameEvent[];
  bike: number;
  nitro: number; // 0..1
  nitroOn: boolean;
};

export type Input = { gas: boolean; brake: boolean; steer: -1 | 0 | 1; nitro?: boolean };

const COLORS = [0xe63946, 0x2a9d8f, 0xf4a261, 0x457b9d, 0xe9c46a, 0x8d99ae, 0xb5179e, 0xffffff];

export function createGame(seed = 1234, bike = 0): GameState {
  return {
    status: 'run', reason: '', time: 0, dist: 0, speed: 14, angle: 0, angVel: 0, x: 0, lane: 1,
    score: 0, wheelieTime: 0, groundT: 0, mult: 1, inWheelie: false, zone: false, bestWheelie: 0, nearMisses: 0,
    obstacles: [], nextId: 1, spawnIn: 40, rng: seed >>> 0, crashT: 0, events: [],
    bike: Math.max(0, Math.min(BIKES.length - 1, bike | 0)), nitro: 1, nitroOn: false,
  };
}

/** Número pseudoaleatório em [0,1) que avança o estado da semente (mulberry32). */
export function rand(s: GameState): number {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const maxSpeed = (dist: number, bonus = 0) => 30 + bonus + Math.min(12, dist / 350);

function spawn(s: GameState) {
  const lanes = [0, 1, 2];
  const first = lanes.splice(Math.floor(rand(s) * 3), 1)[0];
  const picks = [first];
  if (rand(s) < 0.3 + Math.min(0.3, s.dist / 3000)) picks.push(lanes[Math.floor(rand(s) * 2)]); // nunca fecha as 3 faixas
  for (const l of picks) {
    const r = rand(s);
    const kind: Kind = r < 0.55 ? 'car' : r < 0.77 ? 'van' : r < 0.9 ? 'truck' : 'bus';
    const dims = { car: [4.2, 1.8, 7, 13], van: [5.2, 2.0, 6, 10], truck: [8.5, 2.3, 4, 8], bus: [11, 2.5, 5, 9] }[kind];
    s.obstacles.push({
      id: s.nextId++, kind, x: LANES[l], z: -150 - rand(s) * 12, len: dims[0], wid: dims[1],
      speed: dims[2] + rand(s) * (dims[3] - dims[2]), color: COLORS[Math.floor(rand(s) * COLORS.length)], passed: false,
    });
  }
  const gap = Math.max(15, 44 - s.dist / 100) + rand(s) * 14;
  s.spawnIn = gap;
}

function crash(s: GameState, reason: 'colisao' | 'cambalhota') {
  s.status = 'crashed';
  s.reason = reason;
  s.crashT = 0;
  s.events.push(reason === 'colisao' ? 'queda' : 'cambalhota');
}

/** Avança o jogo `dt` segundos. Altera `s` no lugar e o devolve. */
export function step(s: GameState, input: Input, dt: number): GameState {
  dt = Math.min(dt, 1 / 20);

  if (s.status === 'crashed') {
    s.crashT += dt;
    s.speed = Math.max(0, s.speed - 22 * dt);
    for (const o of s.obstacles) o.z += (s.speed - o.speed) * dt;
    return s;
  }

  s.time += dt;
  const spec = BIKES[s.bike] ?? BIKES[0];

  // nitro: gasta enquanto segurado, recarrega devagar (mais rápido empinado)
  s.nitroOn = !!input.nitro && s.nitro > 0.02 && !input.brake;
  if (s.nitroOn) s.nitro = Math.max(0, s.nitro - 0.33 * dt);
  else s.nitro = Math.min(1, s.nitro + (s.inWheelie ? 0.14 : 0.04) * dt);
  const boost = s.nitroOn ? 1 : 0;
  const top = maxSpeed(s.dist, spec.top) * (1 + 0.15 * boost);

  // velocidade
  const accel = input.brake ? -16 : (input.gas ? spec.accel : -1.5) + 12 * boost;
  s.speed = Math.min(top, Math.max(MIN_SPEED, s.speed + accel * dt));

  // equilíbrio: o acelerador levanta, a gravidade e o freio abaixam
  const gasTorque = input.gas || boost ? spec.torque * (1 + 0.2 * boost) * (0.55 + 0.45 * Math.min(1, s.speed / top)) : 0;
  const gravity = s.angle > 0 ? (34 + 0.62 * s.angle) * spec.weight : 0;
  const brakeTorque = input.brake ? spec.brake : 0;
  const wobble = s.angle > 6 ? Math.sin(s.time * 7.3) * s.speed * spec.wobble : 0;
  s.angVel += (gasTorque - gravity - brakeTorque + wobble) * dt - s.angVel * 1.9 * dt;
  s.angle += s.angVel * dt;
  if (s.angle <= 0) {
    s.angle = 0;
    if (s.angVel < 0) s.angVel = 0;
  }
  if (s.angle >= FLIP_ANGLE) {
    crash(s, 'cambalhota');
    return s;
  }

  s.inWheelie = s.angle > WHEELIE_MIN;
  s.zone = s.angle >= ZONE_MIN && s.angle <= ZONE_MAX;

  // pontuação: empinar vale mais, e na zona ideal vale ainda mais
  if (s.inWheelie) {
    s.groundT = 0;
    s.wheelieTime += dt;
    const mult = Math.min(5, 1 + Math.floor(s.wheelieTime / 4));
    if (mult > s.mult) s.events.push('combo');
    s.mult = mult;
    s.score += s.speed * dt * s.mult * (s.zone ? 1.6 : 0.8);
    if (s.wheelieTime > s.bestWheelie) s.bestWheelie = s.wheelieTime;
  } else {
    s.groundT += dt;
    if (s.groundT > 0.5) {
      s.wheelieTime = 0;
      s.mult = 1;
    }
    s.score += s.speed * dt * 0.15;
  }
  s.dist += s.speed * dt;

  // troca de faixa (um toque = uma faixa); quanto mais empinada, mais lenta
  if (input.steer !== 0) s.lane = Math.max(0, Math.min(2, s.lane + input.steer));
  const follow = spec.steer * (1 - Math.min(0.5, s.angle / 120));
  s.x += (LANES[s.lane] - s.x) * Math.min(1, follow * dt);

  // trânsito
  s.spawnIn -= s.speed * dt;
  if (s.spawnIn <= 0) spawn(s);

  const front = s.angle > 25 ? -0.2 : -1.05; // com a roda no ar, só a traseira bate
  for (const o of s.obstacles) {
    o.z += (s.speed - o.speed) * dt;
    const overlapZ = o.z + o.len / 2 > front && o.z - o.len / 2 < 0.9;
    const overlapX = Math.abs(o.x - s.x) < o.wid / 2 + 0.35;
    if (overlapZ && overlapX) {
      crash(s, 'colisao');
      return s;
    }
    if (!o.passed && o.z - o.len / 2 > 0.9) {
      o.passed = true;
      const gap = Math.abs(o.x - s.x) - o.wid / 2 - 0.35;
      if (s.inWheelie && gap < 0.9) {
        s.score += 120 * s.mult;
        s.nearMisses++;
        s.events.push('rente');
      }
    }
  }
  s.obstacles = s.obstacles.filter((o) => o.z < 16);
  if (s.events.length > 8) s.events.splice(0, s.events.length - 8);
  return s;
}
