// Capa del clima en la web: el shader de climaShader.ts dibujado con WebGL. Android usa capaShader.tsx (Skia).
import React, { useEffect, useRef } from 'react';
import { GLSL } from './climaShader';

/** Ritmo del clima: más lento que el tiempo real para que no maree. */
const LENTO = 0.7;

const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.0,1.0);}';

export function CapaShader({ W, H, kind, front, on }: { W: number; H: number; kind: number; front: boolean; on: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    const g = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!g) return;
    const sh = (type: number, src: string) => { const o = g.createShader(type)!; g.shaderSource(o, src); g.compileShader(o); return o; };
    const pr = g.createProgram()!;
    g.attachShader(pr, sh(g.VERTEX_SHADER, VERT));
    g.attachShader(pr, sh(g.FRAGMENT_SHADER, GLSL));
    g.linkProgram(pr);
    if (!g.getProgramParameter(pr, g.LINK_STATUS)) return;
    g.useProgram(pr);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    const a = g.getAttribLocation(pr, 'a');
    g.enableVertexAttribArray(a);
    g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
    const u = (n: string) => g.getUniformLocation(pr, n);
    g.uniform2f(u('res'), W, H);
    g.uniform1f(u('dpr'), dpr);
    g.uniform1f(u('kind'), kind);
    g.uniform1f(u('front'), front ? 1 : 0);
    g.viewport(0, 0, cv.width, cv.height);
    const ut = u('t');
    const draw = (t: number) => { g.uniform1f(ut, t); g.drawArrays(g.TRIANGLES, 0, 3); };
    if (!on) { draw(10); return; }
    let raf = 0;
    let last = 0;
    const t0 = performance.now() - 10000;
    const tick = (now: number) => {
      if (now - last >= 30) { last = now; draw(((now - t0) / 1000) * LENTO % 900); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [W, H, kind, front, on]);
  return <canvas ref={ref} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, pointerEvents: 'none' }} />;
}
