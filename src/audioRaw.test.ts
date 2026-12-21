export {};

declare const require: (m: string) => any;
declare const __dirname: string;
const fs = require('fs');
const path = require('path');

// Los audios del juego van sin carátula (pista de vídeo Theora o imagen incrustada) ni etiquetas,
// para que ningún reproductor los tome por vídeos (el autor 2026-12-21).
const RAW = path.join(__dirname, '../android/app/src/main/res/raw');

/** Número de etiquetas de la cabecera de comentarios de Vorbis. */
function tags(bytes: any) {
  const at = bytes.indexOf('\x03vorbis', 0, 'latin1');
  if (at < 0) return -1;
  const vendor = bytes.readUInt32LE(at + 7);
  return bytes.readUInt32LE(at + 11 + vendor);
}

describe('audios en res/raw', () => {
  const files: string[] = fs.readdirSync(RAW).filter((f: string) => f.endsWith('.ogg'));
  it.each(files)('%s es solo audio, sin carátula ni etiquetas', f => {
    const bytes = fs.readFileSync(path.join(RAW, f));
    expect(bytes.indexOf('\x80theora', 0, 'latin1')).toBe(-1);
    expect(tags(bytes)).toBe(0);
  });
});
