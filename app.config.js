// Esquema de versão: build = A.B.C e versão = B.C
//   A = número da build (execução do CI)   B = série (MINOR)   C = revisão (acompanha a build)
// Ex.: build 11.3.11 → versão 3.11. A tag da release continua `build-A` (o app compara esse A).
// O CI define VERSION_CODE (número da execução). O app compara esse número
// com a tag da última release do GitHub (build-N) para saber se há atualização.
module.exports = ({ config }) => {
  const code = Number(process.env.VERSION_CODE || 1);
  const MINOR = 3;
  return {
    ...config,
    version: `${MINOR}.${code}`,
    android: { ...config.android, versionCode: code },
  };
};
