// O CI define VERSION_CODE (número da execução). O app compara esse número
// com a tag da última release do GitHub (build-N) para saber se há atualização.
module.exports = ({ config }) => {
  const code = Number(process.env.VERSION_CODE || 1);
  return {
    ...config,
    version: `0.3.${code}`,
    android: { ...config.android, versionCode: code },
  };
};
