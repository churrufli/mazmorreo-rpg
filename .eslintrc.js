module.exports = {
  root: true,
  extends: '@react-native',
  rules: {
    'react-native/no-inline-styles': 'off',
    // Los dados y las semillas (rng.ts) usan operaciones de bits a propósito.
    'no-bitwise': 'off',
    // `void promesa;` marca una promesa que no se espera.
    'no-void': ['warn', { allowAsStatement: true }],
  },
};
