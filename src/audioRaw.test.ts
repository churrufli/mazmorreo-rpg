// En Android, react-native-sound reproduce con MediaPlayer, que no abre un OGG que lleve además una pista de
// vídeo Theora (la carátula que algunos programas incrustan). La web sí lo reproduce. Todo el audio de res/raw
// debe ser solo sonido Vorbis.
export {};

declare const require: (m: string) => any;
declare const __dirname: string;
const fs = require('fs');
const path = require('path');
const raw = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'res', 'raw');
const files: string[] = fs.readdirSync(raw).filter((f: string) => f.endsWith('.ogg'));

test.each(files)('%s: solo audio, sin pista de vídeo', (f: string) => {
  expect(fs.readFileSync(path.join(raw, f)).includes('\x80theora', 0, 'latin1')).toBe(false);
});
