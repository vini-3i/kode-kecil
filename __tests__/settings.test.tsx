import { DEFAULTS, sanitize } from '../src/hooks/useSettings';

jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: async () => null, setItem: async () => {} }));

describe('sanitize (carregar e importar configurações)', () => {
  it('aceita valores válidos', () => {
    const out = sanitize({ columns: 5, accent: '#FF00AA', widgetLeft: 'battery', hiddenPackages: ['a.b'], animations: 'none' });
    expect(out).toEqual({ columns: 5, accent: '#FF00AA', widgetLeft: 'battery', hiddenPackages: ['a.b'], animations: 'none' });
  });

  it('descarta valores inválidos e chaves desconhecidas', () => {
    const out = sanitize({ columns: 9, accent: 'vermelho', widgetLeft: 'foo', iconSize: 500, hacker: true, haptics: 'sim' });
    expect(out).toEqual({});
  });

  it('ignora entradas que não são objetos', () => {
    expect(sanitize(null)).toEqual({});
    expect(sanitize('texto')).toEqual({});
    expect(sanitize([1, 2])).toEqual({});
  });

  it('limpa contadores de uso inválidos', () => {
    expect(sanitize({ launchCounts: { a: 2, b: 'x', c: NaN } })).toEqual({ launchCounts: { a: 2 } });
  });

  it('os padrões passam na própria validação', () => {
    const { launchCounts, ...rest } = DEFAULTS;
    expect(sanitize(rest)).toEqual(rest);
  });
});
