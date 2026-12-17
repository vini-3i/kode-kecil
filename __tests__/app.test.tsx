import React from 'react';
import { act, create } from 'react-test-renderer';

// Reanimated/Moti dependem de código nativo: aqui usamos substitutos simples.
// O objetivo é pegar erros de JavaScript (imports faltando, configurações inválidas, props erradas).
jest.mock('react-native-reanimated', () => require('../test-mocks/reanimated'));
jest.mock('expo-battery', () => require('../test-mocks/battery'));
jest.mock('expo-network', () => require('../test-mocks/network'));
jest.mock('moti', () => require('../test-mocks/moti'));

jest.setTimeout(120000);

it('monta o App sem erros', async () => {
  const App = require('../App').default;
  let tree: ReturnType<typeof create> | undefined;
  try {
    await act(async () => {
      tree = create(<App />);
    });
  } catch (e: any) {
    const list = e.errors ?? [e];
    throw new Error(list.map((x: Error) => x.stack ?? String(x)).join('\n---\n'));
  }
  await act(async () => {
    await new Promise((r) => setTimeout(r, 100));
  });
  const out = JSON.stringify(tree!.toJSON());
  expect(out).toContain('Ajustes'); // ícone do app de ajustes na tela inicial
  expect(out).toContain('Buscar'); // botão de busca
});
