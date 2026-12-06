// En Android, react-native-svg recorta por defecto con la regla evenodd (en web, nonzero): si las formas de
// un <ClipPath> se solapan, los solapes se anulan y salen huecos negros (triángulos en los mapas pintados de
// la APK v0.146). Todo elemento SVG recortado debe fijar clipRule="nonzero" para que Android y web se vean igual.
export {};

declare const require: (m: string) => any;
declare const __dirname: string;
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..');

function tsxFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e: any) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return tsxFiles(p);
    return p.endsWith('.tsx') ? [p] : [];
  });
}

/** Etiqueta JSX que contiene la posición i: desde el «<» anterior hasta el «>» que la cierra (sin contar «=>»). */
function tagAt(src: string, i: number): string {
  const start = src.lastIndexOf('<', i);
  let end = i;
  while (end < src.length && !(src[end] === '>' && src[end - 1] !== '=')) end++;
  return src.slice(start, end + 1);
}

const files = [...tsxFiles(path.join(root, 'src')), path.join(root, 'App.tsx')].filter((f: string) => fs.existsSync(f));

test.each(files.map((f: string) => [path.relative(root, f), f]))('%s: todo clipPath lleva clipRule="nonzero"', (_rel: string, file: string) => {
  const src: string = fs.readFileSync(file, 'utf8');
  const sinRegla: string[] = [];
  for (const m of src.matchAll(/\bclipPath=/g)) {
    const tag = tagAt(src, m.index as number);
    // SvgFaceImage ya pone clipRule por dentro (src/ui/FaceImage.tsx).
    if (tag.startsWith('<SvgFaceImage')) continue;
    if (!/clipRule="nonzero"/.test(tag)) sinRegla.push(`línea ${src.slice(0, m.index).split('\n').length}: ${tag.slice(0, 80)}`);
  }
  expect(sinRegla).toEqual([]);
});
