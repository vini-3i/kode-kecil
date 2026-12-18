import { capFirst } from '../src/text';

it('capFirst só maiusculiza a primeira letra', () => {
  expect(capFirst('quinta-feira, 17 de dezembro')).toBe('Quinta-feira, 17 de dezembro');
  expect(capFirst('')).toBe('');
});
