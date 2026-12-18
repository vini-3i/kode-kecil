// A CI define VERSION_CODE (execução do workflow). Versão = 1.<código>.
module.exports = ({ config }) => {
  const code = Number(process.env.VERSION_CODE || 1);
  return { ...config, version: `1.${code}`, android: { ...config.android, versionCode: code } };
};
