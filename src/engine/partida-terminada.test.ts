// Partida terminada (tras la isla): «Continuar aventura» no la abre, para no volver al final cada vez que se entra al juego.
import { newGame } from './game';
import { gameOver, ultimaPartida } from './isla';

test('continuar se salta las partidas terminadas', () => {
  const viva = newGame(1, 'A', 'fighter', 'human');
  const acabada = newGame(2, 'B', 'fighter', 'human');
  acabada.wins = ['hondaroca', 'corazon_hueco', 'montana', 'tumba', 'isla'];
  viva.savedAt = 1; acabada.savedAt = 2;
  expect(gameOver(acabada)).toBe(true);
  expect(ultimaPartida([{ n: 1, g: viva }, { n: 2, g: acabada }, { n: 3, g: undefined }])?.n).toBe(1);
  expect(ultimaPartida([{ n: 2, g: acabada }])).toBeUndefined();
});
