// Shader del clima en combate: lluvia, nevada, viento y niebla dibujados en la GPU.
// El mismo cuerpo vale para Skia (SkSL, Android) y para WebGL (GLSL ES, web): solo cambia la envoltura.
// Coordenadas en puntos de pantalla (dp), con el origen arriba a la izquierda. `t` en segundos de juego (las capas lo pasan a 0,7× para que todo se mueva despacio).
// `kind`: 0 lluvia, 1 nevada, 2 viento, 3 niebla. `front`: 0 capa de fondo (detrás de las cartas), 1 capa de delante.
// Devuelve el color con el alfa premultiplicado.
import type { Weather } from '../engine/combat';

export const KIND: Record<Weather, number> = { rain: 0, snow: 1, wind: 2, fog: 3 };

const BODY = `
uniform vec2 res;
uniform float t;
uniform float kind;
uniform float front;

float h12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float h11(float x) { return h12(vec2(x, x * 0.37 + 11.0)); }

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = h12(i);
  float b = h12(i + vec2(1.0, 0.0));
  float c = h12(i + vec2(0.0, 1.0));
  float d = h12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    s += a * vnoise(p);
    p = vec2(p.x * 1.6 + p.y * 1.2, p.y * 1.6 - p.x * 1.2) + vec2(3.1, 7.7);
    a *= 0.5;
  }
  return s / 0.97;
}
vec2 rot(vec2 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

// Gotas: columnas de ancho cw con trazos de largo len que caen a vel dp/s.
float rainLayer(vec2 p, float cw, float len, float vel, float thick, float dens, float seed) {
  float col = floor(p.x / cw);
  float rc = h11(col + seed);
  float per = len * (1.6 + 2.5 * rc);
  float yy = p.y - t * vel * (0.85 + 0.3 * rc) + rc * 997.0;
  float cell = floor(yy / per);
  float r = h12(vec2(col, cell + seed));
  if (r > dens) return 0.0;
  float fy = yy - cell * per;
  float jit = (h12(vec2(cell, col - seed)) - 0.5) * 0.6;
  float dx = (fract(p.x / cw) - 0.5 - jit) * cw;
  float body = smoothstep(0.0, len, fy) * step(fy, len);
  float w = 1.0 - smoothstep(thick * 0.5, thick * 0.5 + 0.9, abs(dx));
  return body * body * w * (0.55 + 0.45 * r / dens);
}

// Copos: rejilla de celdas de lado g, un copo por celda con vaivén propio.
float snowLayer(vec2 p, float g, float rad, float vel, float drift, float soft, float dens, float seed) {
  vec2 q = vec2(p.x - t * vel * drift, p.y - t * vel);
  vec2 c = floor(q / g);
  float r = h12(c + seed);
  if (r > dens) return 0.0;
  vec2 f = q - c * g;
  float ph = h12(c + seed + 17.0) * 6.2832;
  vec2 o = vec2(0.25 + 0.5 * h12(c + seed + 3.0) + 0.18 * sin(t * (0.6 + r) + ph), 0.25 + 0.5 * h12(c + seed + 9.0)) * g;
  float rr = rad * (0.6 + 0.8 * h12(c + seed + 5.0));
  float d = length(f - o);
  return (1.0 - smoothstep(rr * (1.0 - soft), rr, d)) * (0.55 + 0.45 * r / dens);
}

// Motas que cruzan con el viento, estiradas en horizontal.
float dustLayer(vec2 p, float g, float rad, float vel, float dens, float seed) {
  vec2 q = vec2(p.x - t * vel, p.y);
  vec2 c = floor(q / g);
  float r = h12(c + seed);
  if (r > dens) return 0.0;
  vec2 f = q - c * g;
  vec2 o = vec2(0.5, 0.25 + 0.5 * h12(c + seed + 4.0)) * g;
  o.y += sin(t * 2.0 + q.x * 0.02 + r * 6.0) * g * 0.15;
  vec2 d = (f - o) / vec2(rad * 5.0, rad);
  return 1.0 - smoothstep(0.4, 1.0, length(d));
}

// Hojas que vuelan dando vueltas; devuelve el color premultiplicado.
vec4 leafLayer(vec2 p, float g, float vel, float dens, float seed) {
  vec2 q = vec2(p.x - t * vel, p.y);
  vec2 c = floor(q / g);
  float r = h12(c + seed);
  if (r > dens) return vec4(0.0);
  vec2 f = q - c * g;
  vec2 o = vec2(0.5, 0.3 + 0.4 * h12(c + seed + 4.0)) * g;
  o.y += sin(t * 1.7 + r * 9.0) * g * 0.18;
  float ang = t * (2.0 + 3.0 * r) + r * 6.0;
  vec2 d = rot(f - o, ang);
  float sq = 0.35 + 0.65 * abs(sin(t * 3.1 + r * 5.0));
  float e = length(d / vec2(7.0, 3.2 * sq));
  float a = 1.0 - smoothstep(0.75, 1.0, e);
  vec3 col = mix(vec3(0.42, 0.30, 0.12), vec3(0.55, 0.52, 0.18), h12(c + seed + 8.0));
  col *= 0.75 + 0.35 * smoothstep(-3.0, 3.0, d.y);
  return vec4(col * a * 0.9, a * 0.9);
}

vec4 rain(vec2 p) {
  vec2 q = rot(p, 0.2);
  vec3 col = vec3(0.78, 0.84, 0.92);
  if (front > 0.5) {
    float n = rainLayer(q, 40.0, 140.0, 1500.0, 1.7, 0.35, 71.0);
    return vec4(col, 1.0) * n * 0.5;
  }
  float a = rainLayer(q, 5.0, 30.0, 650.0, 0.7, 0.6, 1.0) * 0.4;
  a += rainLayer(q + vec2(3.0, 0.0), 9.0, 55.0, 900.0, 0.9, 0.55, 7.0) * 0.55;
  a += rainLayer(q + vec2(9.0, 0.0), 17.0, 85.0, 1200.0, 1.2, 0.5, 13.0) * 0.7;
  // Cortinas de agua que barren el campo.
  float cur = fbm(vec2(q.x * 0.006 - t * 0.35, q.y * 0.002 - t * 0.9));
  float veil = smoothstep(0.4, 0.85, cur) * 0.3;
  // Salpicaduras en el suelo: anillos aplastados que se abren y se apagan.
  vec2 g = vec2(70.0, 46.0);
  vec2 c = floor(p / g);
  vec2 f = p - c * g;
  float ph = h12(c + 5.0);
  float k = fract(t * 1.6 + ph);
  vec2 o = vec2(0.2 + 0.6 * h12(c + 2.0), 0.2 + 0.6 * h12(c + 8.0)) * g;
  vec2 d = (f - o) / vec2(1.0, 0.38);
  float ring = 1.0 - smoothstep(0.0, 1.1, abs(length(d) - k * 9.0));
  float spl = ring * (1.0 - k) * step(h12(c + 11.0), 0.55) * 0.35;
  a = min(1.0, a + spl);
  return vec4(col, 1.0) * a + vec4(0.55, 0.62, 0.72, 1.0) * veil * (1.0 - a);
}

vec4 snow(vec2 p) {
  vec3 col = vec3(0.95, 0.97, 1.0);
  if (front > 0.5) {
    float b = snowLayer(p, 130.0, 7.5, 95.0, 0.35, 0.9, 0.35, 41.0) * 0.55;
    b += snowLayer(p + vec2(40.0, 70.0), 70.0, 3.6, 78.0, 0.3, 0.6, 0.30, 47.0) * 0.8;
    float a = min(1.0, b);
    return vec4(col, 1.0) * a;
  }
  float a = snowLayer(p, 12.0, 1.1, 22.0, 0.25, 0.5, 0.55, 3.0) * 0.55;
  a += snowLayer(p + vec2(5.0, 3.0), 22.0, 1.6, 34.0, 0.3, 0.5, 0.45, 9.0) * 0.75;
  a += snowLayer(p + vec2(11.0, 17.0), 40.0, 2.4, 52.0, 0.3, 0.45, 0.40, 15.0) * 0.95;
  // Ventisca: rachas de nieve en polvo que cruzan.
  float gust = fbm(vec2(p.x * 0.004 - t * 0.25, p.y * 0.01 - t * 0.12));
  float veil = smoothstep(0.5, 0.9, gust) * 0.28;
  a = min(1.0, a);
  return vec4(col, 1.0) * a + vec4(0.82, 0.87, 0.95, 1.0) * veil * (1.0 - a);
}

vec4 wind(vec2 p) {
  vec3 col = vec3(0.86, 0.88, 0.86);
  float gust = 0.55 + 0.45 * sin(t * 1.1 + p.x * 0.004) * sin(t * 0.47 + 1.3);
  if (front > 0.5) {
    vec4 l = leafLayer(p, 170.0, 230.0, 0.45, 91.0);
    float s = fbm(vec2(p.x * 0.003 - t * 0.9, p.y * 0.05));
    float w = smoothstep(0.7, 0.8, s) * (1.0 - smoothstep(0.8, 0.9, s)) * 0.18 * gust;
    return l + vec4(col, 1.0) * w * (1.0 - l.a);
  }
  // Corrientes de aire: hilos finos y alargados que corren hacia la derecha.
  float s1 = fbm(vec2(p.x * 0.004 - t * 0.8, p.y * 0.06 + sin(p.x * 0.01 + t) * 0.4));
  float w1 = smoothstep(0.62, 0.70, s1) * (1.0 - smoothstep(0.70, 0.80, s1));
  float s2 = fbm(vec2(p.x * 0.002 - t * 0.45, p.y * 0.025) + 9.0);
  float w2 = smoothstep(0.55, 0.75, s2) * 0.35;
  float d = dustLayer(p, 22.0, 1.0, 260.0, 0.14, 21.0) * 0.7 + dustLayer(p + vec2(13.0, 7.0), 44.0, 1.3, 340.0, 0.12, 29.0) * 0.7;
  float a = min(1.0, (w1 * 0.8 + w2 * 0.3) * gust + d);
  vec4 back = vec4(col, 1.0) * a;
  vec4 l = leafLayer(p, 120.0, 160.0, 0.18, 61.0) * 0.7;
  return l + back * (1.0 - l.a);
}

vec4 fog(vec2 p) {
  vec3 col = vec3(0.80, 0.85, 0.79);
  vec2 q = p * 0.0045;
  float sp = front > 0.5 ? 0.05 : 0.025;
  vec2 w = vec2(fbm(q + vec2(t * sp, 0.0)), fbm(q + vec2(5.2, 1.3) - vec2(t * sp * 0.7, 0.0)));
  float f = fbm(q * 1.4 + 1.8 * w + vec2(t * sp * 1.6, 0.0));
  float low = smoothstep(0.1, 1.0, p.y / res.y);
  if (front > 0.5) {
    float a = smoothstep(0.55, 0.9, f) * (0.10 + 0.22 * low);
    return vec4(col, 1.0) * a;
  }
  float a = smoothstep(0.28, 0.8, f) * (0.4 + 0.5 * low) + low * low * 0.2;
  return vec4(col, 1.0) * min(0.85, a);
}

// Intensidad (el autor 2026-12-31: «más suave, más transparente»): el efecto se ve, pero no tapa ni marea.
// La capa de delante, que pasa por encima de las cartas, va aún más tenue.
vec4 clima(vec2 p) {
  float k = front > 0.5 ? 0.5 : 1.0;
  if (kind < 0.5) return rain(p) * 0.5 * k;
  if (kind < 1.5) return snow(p) * 0.6 * k;
  if (kind < 2.5) return wind(p) * 0.55 * k;
  return fog(p) * 0.6 * k;
}
`;

/** Envoltura para Skia (SkSL). */
export const SKSL = `${BODY}
vec4 main(vec2 p) { return clima(p); }
`;

/** Envoltura para WebGL 1 (GLSL ES 1.0). `dpr` convierte píxeles del lienzo en dp. */
export const GLSL = `precision highp float;
uniform float dpr;
${BODY}
void main() { gl_FragColor = clima(vec2(gl_FragCoord.x, res.y * dpr - gl_FragCoord.y) / dpr); }
`;
