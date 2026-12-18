import { FLIP_ANGLE, LANES, createGame, rand, step, GameState } from '../src/game/physics';

const run = (s: GameState, input: any, secs: number, dt = 1 / 60) => {
  for (let t = 0; t < secs && s.status === 'run'; t += dt) step(s, input, dt);
  return s;
};
const idle = { gas: false, brake: false, steer: 0 as const };
const gas = { gas: true, brake: false, steer: 0 as const };

it('a semente dá a mesma sequência', () => {
  const a = createGame(7);
  const b = createGame(7);
  expect([rand(a), rand(a), rand(a)]).toEqual([rand(b), rand(b), rand(b)]);
});

it('sem acelerar a moto não empina e ganha pouca pontuação', () => {
  const s = createGame(1);
  s.spawnIn = 1e9; // sem trânsito
  run(s, idle, 5);
  expect(s.angle).toBe(0);
  expect(s.inWheelie).toBe(false);
  expect(s.score).toBeGreaterThan(0);
  expect(s.score).toBeLessThan(40);
});

it('segurar o acelerador sem parar dá cambalhota', () => {
  const s = createGame(1);
  s.spawnIn = 1e9;
  run(s, gas, 10);
  expect(s.status).toBe('crashed');
  expect(s.reason).toBe('cambalhota');
  expect(s.events).toContain('cambalhota');
});

it('dá para segurar o grau acelerando e soltando', () => {
  const s = createGame(1);
  s.spawnIn = 1e9;
  // levanta e depois alterna: segura quando está baixo, solta quando passa do ponto
  for (let t = 0; t < 12 && s.status === 'run'; t += 1 / 60) {
    step(s, { gas: s.angle < 46, brake: false, steer: 0 }, 1 / 60);
  }
  expect(s.status).toBe('run');
  expect(s.inWheelie).toBe(true);
  expect(s.wheelieTime).toBeGreaterThan(8);
  expect(s.mult).toBeGreaterThan(1);
  // a zona ideal rende mais que o chão
  expect(s.score).toBeGreaterThan(200);
});

it('o freio abaixa a roda', () => {
  const s = createGame(1);
  s.spawnIn = 1e9;
  s.angle = 50;
  run(s, { gas: false, brake: true, steer: 0 }, 1);
  expect(s.angle).toBe(0);
});

it('trocar de faixa leva a moto para a faixa nova', () => {
  const s = createGame(1);
  s.spawnIn = 1e9;
  step(s, { gas: false, brake: false, steer: -1 }, 1 / 60);
  run(s, idle, 1);
  expect(s.lane).toBe(0);
  expect(s.x).toBeCloseTo(LANES[0], 1);
  step(s, { gas: false, brake: false, steer: -1 }, 1 / 60); // já está na borda
  expect(s.lane).toBe(0);
});

it('bater num carro na mesma faixa é colisão', () => {
  const s = createGame(1);
  s.spawnIn = 1e9;
  s.obstacles.push({ id: 1, kind: 'car', x: 0, z: -20, len: 4.2, wid: 1.8, speed: 7, color: 0xff0000, passed: false });
  run(s, idle, 5);
  expect(s.status).toBe('crashed');
  expect(s.reason).toBe('colisao');
});

it('passar por carro em outra faixa não bate', () => {
  const s = createGame(1);
  s.spawnIn = 1e9;
  s.obstacles.push({ id: 1, kind: 'car', x: LANES[2], z: -20, len: 4.2, wid: 1.8, speed: 4, color: 0xff0000, passed: false });
  run(s, idle, 6);
  expect(s.status).toBe('run');
  expect(s.obstacles.length).toBe(0); // já ficou para trás e foi removido
});

it('passar rente de carro empinado dá bônus', () => {
  const s = createGame(1);
  s.spawnIn = 1e9;
  s.angle = 45;
  // carro na faixa ao lado, bem perto
  s.obstacles.push({ id: 1, kind: 'car', x: LANES[2], z: -12, len: 4.2, wid: 1.8, speed: 7, color: 1, passed: false });
  s.x = LANES[1] + 0.9; // moto "puxada" para o lado do carro
  s.lane = 1;
  const before = s.nearMisses;
  for (let t = 0; t < 3 && s.status === 'run'; t += 1 / 60) {
    s.x = LANES[1] + 0.9;
    step(s, { gas: s.angle < 46, brake: false, steer: 0 }, 1 / 60);
  }
  expect(s.nearMisses).toBeGreaterThan(before);
  expect(s.events).toContain('rente');
});

it('o trânsito nunca fecha as três faixas', () => {
  const s = createGame(99);
  for (let i = 0; i < 300; i++) {
    s.obstacles = [];
    s.spawnIn = 0;
    step(s, idle, 0.001);
    const xs = new Set(s.obstacles.map((o) => o.x));
    expect(xs.size).toBeLessThan(3);
  }
});

it('ângulo máximo é o limite da cambalhota', () => {
  expect(FLIP_ANGLE).toBeGreaterThan(60);
});

import { BIKES } from '../src/game/physics';

describe('motos e nitro', () => {
  it('cada moto tem comportamento próprio (a esportiva é mais veloz)', () => {
    const topOf = (b: number) => {
      const s = createGame(9, b);
      for (let i = 0; i < 60 * 40; i++) {
        step(s, { gas: s.angle < 40, brake: false, steer: 0 }, 1 / 60);
        s.obstacles = []; // sem trânsito para medir só a velocidade
        s.spawnIn = 999;
        if (s.status === 'crashed') break;
      }
      return s.speed;
    };
    expect(topOf(2)).toBeGreaterThan(topOf(1));
  });

  it('o nitro acelera, gasta a carga e recarrega depois', () => {
    const s = createGame(4, 0);
    s.speed = 20;
    for (let i = 0; i < 60; i++) step(s, { gas: false, brake: false, steer: 0, nitro: true }, 1 / 60);
    expect(s.nitroOn).toBe(true);
    expect(s.speed).toBeGreaterThan(25);
    expect(s.nitro).toBeLessThan(0.8);
    const gasto = s.nitro;
    for (let i = 0; i < 120; i++) step(s, { gas: false, brake: false, steer: 0 }, 1 / 60);
    expect(s.nitro).toBeGreaterThan(gasto);
  });

  it('as motos liberam por recorde, em ordem crescente', () => {
    const u = BIKES.map((b) => b.unlock);
    expect(u[0]).toBe(0);
    expect([...u].sort((a, b) => a - b)).toEqual(u);
  });
});
