/** @type {import('@commitlint/types').UserConfig} */
const config = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'body-max-line-length': [2, 'always', 100],
    // Renovate's titles name the package and version, which can run long.
    'header-max-length': [2, 'always', 100],
    'scope-case': [2, 'always', 'kebab-case'],
  },
};

export default config;
