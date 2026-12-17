jest.mock('../modules/cora-launcher', () => ({
  getVersionInfo: () => ({ versionCode: 11, versionName: '3.11' }),
}));

import { formatVersion } from '../src/version';

it('build = A.B.C e versão = B.C', () => {
  expect(formatVersion()).toEqual({ code: 11, version: '3.11', build: '11.3.11' });
});

it('app.config gera versionName 3.N e versionCode N', () => {
  process.env.VERSION_CODE = '12';
  const cfg = require('../app.config.js')({ config: { android: {} } });
  expect(cfg.version).toBe('3.12');
  expect(cfg.android.versionCode).toBe(12);
});
