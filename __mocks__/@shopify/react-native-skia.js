// Skia es código nativo: en los tests las capas del clima no dibujan nada.
const Nada = () => null;
module.exports = {
  Canvas: Nada,
  Fill: Nada,
  Shader: Nada,
  Skia: { RuntimeEffect: { Make: () => null } },
};
