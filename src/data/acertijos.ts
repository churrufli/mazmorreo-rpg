// Acertijos que abren la escalera de cada sótano. Las piezas ocupan casillas de la sala del secreto:
// no se pisan y se tocan desde la casilla de al lado.
//   girar: cada toque gira la pieza; se resuelve cuando todas miran a la escalera (start = dirección inicial, índice de DIRS).
//   orden: las piezas se encienden en un orden y hay que tocarlas igual (order = índices de las piezas).
//   vapor: cada válvula cambia su chorro y el de las de al lado en la lista; se resuelve sin vapor (start = 1 con vapor).
export interface Acertijo {
  id: string;
  zone: string;
  /** Secreto que abre (marca `secret` del plano, con la escalera del sótano). */
  secret: string;
  kind: 'girar' | 'orden' | 'vapor';
  img: string;
  /** Nombre de las piezas, para la pista de percepción. */
  name: string;
  /** Casillas "q,r". */
  pieces: string[];
  start?: number[];
  order?: number[];
}

export const ACERTIJOS: Acertijo[] = [
  { id: 'z2_acertijo', zone: 'z2', secret: 'z2_sot', kind: 'girar', img: 'monje_arrodillado', name: 'los monjes de piedra', pieces: ['8,18', '9,19', '7,20'], start: [3, 0, 2] },
  { id: 'b2_acertijo', zone: 'b2', secret: 'b2_sot', kind: 'orden', img: 'setas_luminosas', name: 'las setas luminosas', pieces: ['9,11', '5,10', '8,9'], order: [1, 2, 0] },
  { id: 'm3_acertijo', zone: 'm3', secret: 'm3_sot', kind: 'vapor', img: 'valvulas', name: 'las válvulas', pieces: ['10,9', '9,11', '8,11'], start: [0, 1, 0] },
  { id: 's2_acertijo', zone: 's2', secret: 's2_sot', kind: 'girar', img: 'cobra_bronce', name: 'las cobras de bronce', pieces: ['-9,31', '-11,32', '-11,33'], start: [0, 5, 3] },
  { id: 'c3_acertijo', zone: 'c3', secret: 'c3_sot', kind: 'orden', img: 'baliza', name: 'las balizas', pieces: ['11,21', '9,22', '11,23'], order: [2, 0, 1] },
];
