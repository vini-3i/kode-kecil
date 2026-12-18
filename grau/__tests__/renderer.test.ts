import { createRenderer } from '../src/game/renderer';
import { createWorld, BIKE_COLORS } from '../src/game/scene';
import { createGame, step } from '../src/game/physics';

import { fakeGL } from './fakeGL';

it('renderer do three roda com um GL falso (sem document/window)', () => {
  const gl = fakeGL();
  const { renderer } = createRenderer(gl);
  const world = createWorld(BIKE_COLORS[0].hex, 2);
  const s = createGame(3);
  for (let i = 0; i < 30; i++) {
    step(s, { gas: true, brake: false, steer: 0 }, 1 / 60);
    world.update(s, 1 / 60);
    renderer.render(world.scene, world.camera);
  }
});

it('os modos gráficos 1 e 2 também desenham', () => {
  for (const mode of [1, 2]) {
    const { renderer } = createRenderer(fakeGL());
    const world = createWorld(BIKE_COLORS[0].hex, 2, 1, mode);
    const s = createGame(3, 1);
    for (let i = 0; i < 10; i++) {
      step(s, { gas: true, brake: false, steer: 0 }, 1 / 60);
      world.update(s, 1 / 60);
      renderer.render(world.scene, world.camera);
    }
  }
});
