import { createWorld, BIKE_COLORS } from '../src/game/scene';
import { createGame, step } from '../src/game/physics';

it('monta o mundo e desenha vários quadros sem erro', () => {
  const w = createWorld(BIKE_COLORS[0].hex, 16 / 9, 0);
  const s = createGame(5);
  for (let i = 0; i < 600; i++) {
    step(s, { gas: s.angle < 46, brake: false, steer: i % 120 === 0 ? 1 : 0 }, 1 / 60);
    w.update(s, 1 / 60);
  }
  expect(w.scene.children.length).toBeGreaterThan(50);
  w.setBikeColor(BIKE_COLORS[2].hex);
  w.setAspect(2);
  w.reset(createGame(1));
});

it('desenha a queda (colisão e cambalhota)', () => {
  const w = createWorld(BIKE_COLORS[1].hex);
  for (const reason of ['colisao', 'cambalhota'] as const) {
    const s = createGame(1);
    s.status = 'crashed';
    s.reason = reason;
    for (let i = 0; i < 90; i++) {
      s.crashT += 1 / 60;
      w.update(s, 1 / 60);
    }
  }
});

it('monta as 4 motos e percorre o ciclo dia/noite', () => {
  for (let b = 0; b < 4; b++) {
    const w = createWorld(BIKE_COLORS[b].hex, 2, b);
    const s = createGame(2, b);
    for (let d = 0; d < 2300; d += 50) {
      s.dist = d;
      s.nitroOn = d % 100 === 0;
      w.update(s, 1 / 30);
    }
  }
});
