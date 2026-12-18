import React from 'react';
import { act, create } from 'react-test-renderer';

// Reanimated/Moti dependem de código nativo: aqui usamos substitutos simples.
// O objetivo é pegar erros de JavaScript (imports faltando, configurações inválidas, props erradas).
jest.mock('react-native-reanimated', () => require('../test-mocks/reanimated'));
jest.mock('expo-battery', () => require('../test-mocks/battery'));
jest.mock('expo-network', () => require('../test-mocks/network'));
jest.mock('moti', () => require('../test-mocks/moti'));

jest.setTimeout(120000);

const store = (globalThis as any).mockAsyncStore as Record<string, string>;

async function render() {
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
  return tree!;
}

beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k];
});

it('primeiro uso mostra as boas-vindas', async () => {
  const out = JSON.stringify((await render()).toJSON());
  expect(out).toContain('Bem-vindo ao Cora');
  expect(out).toContain('Começar');
});

for (const layout of ['grid', 'list', 'minimal']) {
  it(`monta a tela inicial (${layout}), o painel Hoje e a Biblioteca`, async () => {
    store['cora.settings.v5'] = JSON.stringify({ onboarded: true, homeLayout: layout });
    const out = JSON.stringify((await render()).toJSON());
    expect(out).toContain('Ajustes'); // app de ajustes na tela inicial
    expect(out).toContain('Biblioteca');
    expect(out).toContain('Bluetooth'); // atalho do painel Hoje
  });
}

it('quem já usava a versão anterior pula as boas-vindas', async () => {
  store['cora.settings.v4'] = JSON.stringify({ columns: 5 });
  const out = JSON.stringify((await render()).toJSON());
  expect(out).not.toContain('Bem-vindo ao Cora');
  expect(out).toContain('Buscar');
});

it('painel de controle: Bluetooth abre um diálogo e o slider de brilho existe', async () => {
  const { ControlPanel } = require('../src/components/Controls');
  const { SettingsProvider } = require('../src/hooks/useSettings');
  let tree: ReturnType<typeof create> | undefined;
  await act(async () => {
    tree = create(
      <SettingsProvider>
        <ControlPanel />
      </SettingsProvider>
    );
  });
  const find = (label: string) => tree!.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');
  expect(tree!.root.findAll((n) => n.props.accessibilityLabel === 'Brilho').length).toBeGreaterThan(0);
  await act(async () => {
    find('Bluetooth')[0].props.onPress();
  });
  expect(JSON.stringify(tree!.toJSON())).toContain('Abrir Bluetooth');
});

it('Ajustes: mostra versão, busca e abre uma página', async () => {
  const { SettingsApp } = require('../src/screens/SettingsApp');
  const { SettingsProvider } = require('../src/hooks/useSettings');
  let tree: ReturnType<typeof create> | undefined;
  await act(async () => {
    tree = create(
      <SettingsProvider>
        <SettingsApp visible apps={[]} onClose={() => {}} />
      </SettingsProvider>
    );
  });
  let out = JSON.stringify(tree!.toJSON());
  expect(out).toContain('Cora Launcher');
  expect(out).toContain('Buscar nos ajustes');
  const nav = tree!.root.findAll((n) => n.props.accessibilityLabel === 'Aparência' && typeof n.props.onPress === 'function');
  await act(async () => {
    nav[0].props.onPress();
  });
  out = JSON.stringify(tree!.toJSON());
  expect(out).toContain('Papel de parede');
});

it('Ajustes: página Sistema mostra bateria, armazenamento e permissões', async () => {
  const { SettingsApp } = require('../src/screens/SettingsApp');
  const { SettingsProvider } = require('../src/hooks/useSettings');
  let tree: ReturnType<typeof create> | undefined;
  await act(async () => {
    tree = create(
      <SettingsProvider>
        <SettingsApp visible initialPage="system" apps={[]} onClose={() => {}} />
      </SettingsProvider>
    );
  });
  const out = JSON.stringify(tree!.toJSON());
  expect(out).toContain('Sistema Android');
  expect(out).toContain('Armazenamento');
  expect(out).toContain('PERMISSÕES DO CORA');
});

it('Informações do app: mostra permissões, uso e detalhes', async () => {
  const { AppInfoSheet } = require('../src/components/AppInfoSheet');
  const { SettingsProvider } = require('../src/hooks/useSettings');
  const app = { packageName: 'demo.mensagens', label: 'Mensagens', icon: '' };
  let tree: ReturnType<typeof create> | undefined;
  await act(async () => {
    tree = create(
      <SettingsProvider>
        <AppInfoSheet app={app} notifications={2} onClose={() => {}} onOpen={() => {}} onUninstall={() => {}} onHide={() => {}} />
      </SettingsProvider>
    );
  });
  const out = JSON.stringify(tree!.toJSON());
  for (const t of ['Informações do app', 'Mensagens', 'Câmera', 'Microfone', 'Google Play Store', 'Tempo de uso hoje', '2 notificações']) expect(out).toContain(t);
});

it('Ajustes: Tempo de uso lista os apps mais usados', async () => {
  const { SettingsApp } = require('../src/screens/SettingsApp');
  const { SettingsProvider } = require('../src/hooks/useSettings');
  const apps = ['telefone', 'mensagens', 'câmera', 'galeria', 'relógio', 'calculadora'].map((l) => ({ packageName: `demo.${l}`, label: l, icon: '' }));
  let tree: ReturnType<typeof create> | undefined;
  await act(async () => {
    tree = create(
      <SettingsProvider>
        <SettingsApp visible initialPage="usage" apps={apps} onClose={() => {}} />
      </SettingsProvider>
    );
  });
  const out = JSON.stringify(tree!.toJSON());
  expect(out).toContain('TEMPO DE TELA HOJE');
  expect(out).toContain('telefone');
});

it('animação de abertura: play monta o overlay com o app', async () => {
  const { useLaunchOverlay } = require('../src/components/LaunchOverlay');
  let api: any;
  function Probe() {
    api = useLaunchOverlay();
    return api.node;
  }
  let tree: ReturnType<typeof create> | undefined;
  await act(async () => {
    tree = create(<Probe />);
  });
  expect(tree!.toJSON()).toBeNull();
  const launched = jest.fn();
  await act(async () => {
    api.play({ packageName: 'demo.x', label: 'Xis', icon: '' }, { x: 10, y: 20, w: 58, h: 58, radius: 13 }, launched);
  });
  expect(JSON.stringify(tree!.toJSON())).toContain('X');
  await act(async () => {
    await new Promise((r) => setTimeout(r, 260));
  });
  expect(launched).toHaveBeenCalled();
});
