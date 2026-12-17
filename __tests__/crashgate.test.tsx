import React from 'react';
import { act, create } from 'react-test-renderer';

let mockPending: string | null = null;
jest.mock('../modules/cora-launcher', () => ({
  getPendingCrash: () => mockPending,
  clearPendingCrash: () => {
    mockPending = null;
  },
  markBootOk: () => {},
}));
// O app de verdade não é necessário aqui.
jest.mock('../App', () => ({ __esModule: true, default: () => require('react').createElement('Text', null, 'APP-OK') }), { virtual: false });

jest.setTimeout(60000);

const render = async () => {
  const CrashGate = require('../src/CrashGate').default;
  let tree: ReturnType<typeof create> | undefined;
  await act(async () => {
    tree = create(<CrashGate />);
  });
  return tree!;
};

it('abre o app quando não há falha pendente', async () => {
  mockPending = null;
  const tree = await render();
  expect(JSON.stringify(tree.toJSON())).toContain('APP-OK');
  tree.unmount();
});

it('mostra o relatório quando a última abertura falhou', async () => {
  mockPending = 'Data: hoje\n\njava.lang.IllegalStateException: boom';
  const tree = await render();
  const out = JSON.stringify(tree.toJSON());
  expect(out).toContain('O Cora fechou na última vez');
  expect(out).toContain('boom');
  expect(out).not.toContain('APP-OK');
  tree.unmount();
});
