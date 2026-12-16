// Figuras del portafolio: cada una representa la sección donde aparece.
// Mismo contrato que formas.js: (N, aspecto, alto_px, opciones) -> { pos, tam, color?, fx?, ... }
import { Molde, azar } from './formas.js';

// ---------------------------------------------------------------------------
// PORTADA · Sólidos perfectos (platónicos). Aristas + vértices, giran solos (giro: 3).
const PHI = (1 + Math.sqrt(5)) / 2, IP = 1 / PHI;
const signos = (v) => v.reduce((s, c) => s.flatMap((p) => (c === 0 ? [[...p, 0]] : [[...p, c], [...p, -c]])), [[]]);
export const SOLIDOS = [
  { nombre: 'Tetraedro', caras: 4, v: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]] },
  { nombre: 'Cubo', caras: 6, v: signos([1, 1, 1]) },
  { nombre: 'Octaedro', caras: 8, v: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] },
  { nombre: 'Dodecaedro', caras: 12, v: [...signos([1, 1, 1]), ...signos([0, IP, PHI]), ...signos([IP, PHI, 0]), ...signos([PHI, 0, IP])] },
  { nombre: 'Icosaedro', caras: 20, v: [...signos([0, 1, PHI]), ...signos([1, PHI, 0]), ...signos([PHI, 0, 1])] },
];
export function solido(N, a, px, { punto = 2, indice = 4 } = {}) {
  const s = SOLIDOS[indice % SOLIDOS.length], L = new Molde(N, a, 5 + indice), r = L.r;
  const radio = Math.hypot(...s.v[0]), R = Math.min(0.37, a * 0.37);
  const V = s.v.map((p) => p.map((c) => (c / radio) * R));
  const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  let minimo = Infinity; V.forEach((p, i) => V.slice(i + 1).forEach((q) => { minimo = Math.min(minimo, d(p, q)); }));
  const aristas = []; V.forEach((p, i) => V.forEach((q, j) => { if (j > i && d(p, q) < minimo * 1.01) aristas.push([p, q]); })); // arista = par más cercano
  const porArista = Math.floor(Math.min(N * 0.7, 9000) / aristas.length), j = () => (r() - 0.5) * 0.006;
  aristas.forEach(([p, q]) => { for (let k = 0; k < porArista; k++) { const t = (k + 0.5) / porArista; L.punto(p[0] + (q[0] - p[0]) * t + j(), p[1] + (q[1] - p[1]) * t + j(), p[2] + (q[2] - p[2]) * t + j(), punto * 1.15); } });
  V.forEach((p) => { for (let k = 0; k < 90; k++) L.punto(p[0] + (r() - 0.5) * 0.026, p[1] + (r() - 0.5) * 0.026, p[2] + (r() - 0.5) * 0.026, punto * 1.5); });
  const polvo = Math.min(L.libres, 2600), ORO = Math.PI * (3 - Math.sqrt(5)); // esfera circunscrita, muy tenue
  for (let i = 0; i < polvo; i++) { const y = 1 - (2 * (i + 0.5)) / polvo, q = Math.sqrt(1 - y * y); L.punto(Math.cos(i * ORO) * q * R, y * R, Math.sin(i * ORO) * q * R, punto * 0.35); }
  return L.cerrar({ agit: 0.45, giro: 3, leyenda: `${s.nombre} · ${s.caras} caras · sólido perfecto` });
}

// ---------------------------------------------------------------------------
// Muestreo de un dibujo hecho en canvas: los píxeles opacos se vuelven puntos.
//   fx(x, y) opcional: devuelve > 0 para que los puntos de esa zona laten.
function muestrear(L, lienzo, a, { punto = 2, fx, z, caja = 0.92 } = {}) {
  const W = lienzo.width, H = lienzo.height;
  const d = lienzo.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const cand = [];
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 40) cand.push([x, y]);
  const r = L.r;
  for (let i = cand.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [cand[i], cand[k]] = [cand[k], cand[i]]; }
  const alto = Math.min(caja, (caja * a) / (W / H)), ancho = alto * (W / H), n = Math.min(L.libres, cand.length);
  for (let i = 0; i < n; i++) {
    const [x, y] = cand[i], prof = z ? z(r) : { z: 0, t: 1 };
    L.punto(((x + r() * 2) / W - 0.5) * ancho, (0.5 - (y + r() * 2) / H) * alto, prof.z, punto * prof.t);
    const f = fx ? fx(x, y, r) : 0; if (f) L.latir(f);
  }
}
const lienzoDe = (W, H) => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d', { willReadFrequently: true })]; };

// PERFIL · El nombre completo en letra cursiva (imagen ya renderizada, igual en todos los equipos).
export function firma(N, a, px, { img, punto = 2 } = {}) {
  const L = new Molde(N, a, 11), [c, g] = lienzoDe(1200, Math.round(1200 * (img.height / img.width)));
  g.drawImage(img, 0, 0, c.width, c.height);
  muestrear(L, c, a, { punto, caja: 0.98 });
  return L.cerrar({ agit: 0.45, leyenda: 'Juan Pablo Mosquera' });
}

// PROYECTOS · Mini render "low poly": caras con color y luz -> puntos ordenados de atrás hacia adelante,
// para que la nube se vea como un objeto sólido (no como un contorno transparente).
const LUZ = [-0.36, 0.66, 0.66];
const resta = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const cruz3 = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const largo3 = (p) => Math.hypot(p[0], p[1], p[2]);
const unit = (p) => { const l = largo3(p) || 1; return [p[0] / l, p[1] / l, p[2] / l]; };
// Misma transformación que el shader (giro 4): balanceo en Y, leve inclinación y perspectiva.
const girar = (p, yaw = 0.42) => { const c = Math.cos(yaw), s = Math.sin(yaw), x = p[0] * c + p[2] * s, z = -p[0] * s + p[2] * c; return [x, p[1] * 0.985 - z * 0.17, p[1] * 0.17 + z * 0.985]; };
const proyectar = (p) => { const v = girar(p), k = 1 / (1 - v[2] * 0.55); return [v[0] * k, v[1] * k, v[2]]; };
const seVe = (n) => [0.16, 0.42, 0.68].some((y) => girar(n, y)[2] > 0.02); // visible en algún momento del balanceo
const luzDe = (n, base = 0.42, fuerza = 0.68) => { const v = girar(n); return base + fuerza * Math.max(0, v[0] * LUZ[0] + v[1] * LUZ[1] + v[2] * LUZ[2]); };

// Escribe los puntos con la tinta de la página (sin colores propios): el brillo se logra con el tamaño.
function emitir(L, pts, { px, S, estatico, punto }) {
  for (let i = pts.length - 1; i > 0; i--) { const k = Math.floor(L.r() * (i + 1)); [pts[i], pts[k]] = [pts[k], pts[i]]; }
  for (const q of pts) {
    let p = [q.p[0] * S, q.p[1] * S, q.p[2] * S];
    if (estatico) { const v = proyectar(p); p = [v[0], v[1], 0]; }
    if (!L.punto(p[0], p[1], p[2], punto * Math.max(0.8, q.t * 1.4))) break;   // mismo grosor que el bot de IA
  }
}

// Caras -> puntos, en el mismo lenguaje que las barras: aristas densas y claras, superficie suelta.
// tono (0..1) dice cuánta materia tiene la cara; tex(u,v) permite dibujar sobre ella (dígitos, serigrafía).
function deCaras(caras, S, px, maximo, r) {
  const visibles = caras.map((f) => ({ ...f, n: unit(cruz3(resta(f.v[1], f.v[0]), resta(f.v[3], f.v[0]))) })).filter((f) => seVe(f.n));
  let paso = 3 / px, pts;                                                          // separación entre puntos (~3 px)
  do {
    pts = [];
    const q = paso / S;                                                            // la misma separación en unidades del modelo
    for (const f of visibles) {
      const [a0, a1, a2, a3] = f.v, ancho = largo3(resta(a1, a0)), alto = largo3(resta(a3, a0));
      const en = (u, v) => [0, 1, 2].map((c) => a0[c] * (1 - u) * (1 - v) + a1[c] * u * (1 - v) + a2[c] * u * v + a3[c] * (1 - u) * v);
      const fino = f.tex ? 0.55 : 1, nu = Math.max(1, Math.round(ancho / (q * fino))), nv = Math.max(1, Math.round(alto / (q * fino)));
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const u = (i + 0.5 + (r() - 0.5) * 0.35) / nu, v = (j + 0.5 + (r() - 0.5) * 0.35) / nv;
        const marca = f.tex ? f.tex(u, v) : 0;
        if (marca > 0.5) pts.push({ p: en(u, v), t: 1.15 });
        else if (marca >= 0 && r() < f.tono * (f.tex ? 0.45 : 1)) pts.push({ p: en(u, v), t: 0.6 + 0.4 * f.tono * luzDe(f.n) });
      }
      if (f.sinBorde) continue;
      for (let e = 0; e < 4; e++) {                                                // aristas
        const p0 = f.v[e], p1 = f.v[(e + 1) % 4], n = Math.ceil(largo3(resta(p1, p0)) / (q * 0.38));
        for (let i = 0; i < n; i++) pts.push({ p: [0, 1, 2].map((c) => p0[c] + ((p1[c] - p0[c]) * i) / n), t: f.borde ?? 0.95 });
      }
    }
    paso *= 1.08;
  } while (pts.length > maximo);
  return pts;
}

// Caja (6 caras) y cilindro (lados + tapa), con las caras orientadas hacia afuera.
function cajaPoli(cx, cy, cz, w, h, d, tono, extra = {}) {
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2;
  return [
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]],
    [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
    [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
  ].map((v, i) => ({ v, tono, ...(i === 0 ? extra : {}) }));
}
function cilindroPoli(cx, cy, z0, z1, r, tono, lados = 10) {
  const P = (k, z) => { const an = (k / lados) * Math.PI * 2; return [cx + Math.cos(an) * r, cy + Math.sin(an) * r, z]; };
  return Array.from({ length: lados }, (_, k) => [{ v: [P(k, z0), P(k + 1, z0), P(k + 1, z1), P(k, z1)], tono }]).flat();
}

// PROYECTOS · 1) "Diseño 3D": letras extruidas sobre el piso de una ventana 3D, con sus ejes.
export function texto3D(N, a, px, { texto = 'Diseño 3D', estatico = false, punto = 2 } = {}) {
  const L = new Molde(N, a, 21), lineas = texto.split('\n');
  const [c, g] = lienzoDe(1200, lineas.length > 1 ? 640 : 300);
  g.font = '900 250px "Segoe UI", system-ui, sans-serif';
  const s = Math.min(lineas.length > 1 ? 290 : 250, (250 * 1140) / Math.max(...lineas.map((l) => g.measureText(l).width)));
  g.font = `900 ${s}px "Segoe UI", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  lineas.forEach((l, k) => g.fillText(l, c.width / 2, c.height / 2 + (k - (lineas.length - 1) / 2) * s * 1.05));
  const d = g.getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height;
  const lleno = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[((y | 0) * W + (x | 0)) * 4 + 3] > 120;
  const S = Math.min(a * (lineas.length > 1 ? 0.74 : 0.72), (0.66 * W) / H), fondo = 0.075, max = Math.min(N, 20000);
  const hayTexto = (x, y) => [(x + 0.5) * W - 0.5, H / 2 - y * W];             // modelo (ancho = 1) -> píxel del dibujo
  const q = (estatico ? 2.8 : 3.1) / (S * px), px2 = q * W, r = L.r, pts = [];
  const j = () => (r() - 0.5) * q * 0.45;
  for (let y = -H / W / 2; y < H / W / 2; y += q) for (let x = -0.5; x < 0.5; x += q) {
    const [ix, iy] = hayTexto(x, y);
    if (!lleno(ix, iy)) continue;
    pts.push({ p: [x + j(), y + j(), fondo], t: 1.2 });                           // cara frontal
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) {                  // contorno y costados
      if (lleno(ix + dx * px2, iy - dy * px2)) continue;
      const ex = x + (dx * q) / 2, ey = y + (dy * q) / 2;
      pts.push({ p: [ex, ey, fondo], t: 1.15 });                                  // filo de adelante
      pts.push({ p: [ex, ey, fondo], t: 1.3 });
      if (!seVe([dx, dy, 0])) continue;
      pts.push({ p: [ex, ey, -fondo], t: 0.7 });                                  // filo de atrás
      for (let z = -fondo; z < fondo; z += q * 3.4) pts.push({ p: [ex, ey, z + j()], t: 0.45 });
    }
  }
  const piso = -(H / W) / 2 - 0.012, fino = q * 2.4;                              // piso en perspectiva, muy tenue
  for (let i = -6; i <= 6; i++) for (let z = -0.2; z <= 0.2; z += fino) pts.push({ p: [i * 0.095, piso, z], t: 0.3 });
  for (let k = -4; k <= 4; k++) for (let x = -0.57; x <= 0.57; x += fino) pts.push({ p: [x, piso, k * 0.05], t: 0.3 });
  const o = [-0.56, piso, 0.14];                                                  // los tres ejes
  for (let t = 0; t < 0.11; t += q * 0.45) pts.push({ p: [o[0] + t, o[1], o[2]], t: 0.9 }, { p: [o[0], o[1] + t, o[2]], t: 0.9 }, { p: [o[0], o[1], o[2] + t], t: 0.9 });
  const letras = pts.filter((v) => v.t >= 1.2), resto = pts.filter((v) => v.t < 1.2);
  const caben = Math.max(0, L.N - letras.length), salto = Math.max(1, resto.length / Math.max(1, caben));
  emitir(L, letras.concat(Array.from({ length: Math.min(caben, resto.length) }, (_, i) => resto[Math.floor(i * salto)])), { px, S, estatico, punto });
  return L.cerrar({ agit: 0.3, giro: estatico ? 0 : 4, leyenda: 'Diseño 3D · modelado, texturas y animación' });
}

// PROYECTOS · 2) Placa tipo Arduino en low poly: tarjeta, puertos, chip, pines, condensadores y LEDs.
export function placa(N, a, px, { estatico = false, punto = 2 } = {}) {
  const L = new Molde(N, a, 31);
  const [c, g] = lienzoDe(1000, 740);                                              // serigrafía: blanco = trazo
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 11; g.lineJoin = 'round';
  [[[220, 190], [360, 190], [420, 250], [420, 330]], [[260, 560], [420, 560], [500, 500]], [[870, 180], [800, 250], [800, 420], [720, 500]], [[300, 330], [350, 380], [350, 470]]]
    .forEach((p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); });
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 130px "Segoe UI", sans-serif'; g.fillText('UNO', 730, 285);
  g.lineWidth = 20; g.beginPath(); g.arc(470, 280, 48, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(566, 280, 48, 0, Math.PI * 2); g.stroke(); // ∞
  g.lineWidth = 12; [[60, 60], [940, 70], [940, 690], [300, 690]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 26, 0, Math.PI * 2); g.stroke(); });
  const d = g.getImageData(0, 0, 1000, 740).data;
  const serigrafia = (u, v) => (d[(Math.min(739, ((1 - v) * 740) | 0) * 1000 + Math.min(999, (u * 1000) | 0)) * 4 + 3] > 100 ? 1 : 0);

  const METAL = 0.55, NEGRO = 0.08, PIN = 0.9;                                     // tonos
  const caras = [...cajaPoli(0, 0, -0.022, 1.0, 0.74, 0.044, 0.22, { tex: serigrafia })];
  caras.push(...cajaPoli(-0.43, 0.17, 0.065, 0.24, 0.18, 0.13, METAL), ...cajaPoli(-0.43, -0.22, 0.055, 0.2, 0.14, 0.11, NEGRO));   // USB y alimentación
  caras.push(...cajaPoli(0.14, -0.11, 0.048, 0.44, 0.12, 0.066, NEGRO));                                                              // microcontrolador
  for (let i = 0; i < 14; i++) { const x = -0.055 + i * 0.03; caras.push(...cajaPoli(x, -0.031, 0.022, 0.011, 0.036, 0.022, PIN, { sinBorde: true }), ...cajaPoli(x, -0.189, 0.022, 0.011, 0.036, 0.022, PIN, { sinBorde: true })); }
  caras.push(...cajaPoli(-0.17, 0.1, 0.022, 0.11, 0.11, 0.044, NEGRO), ...cajaPoli(-0.02, 0.03, 0.022, 0.09, 0.045, 0.044, METAL));   // chip y cristal
  caras.push(...cajaPoli(0.13, 0.315, 0.045, 0.66, 0.058, 0.09, NEGRO), ...cajaPoli(0.17, -0.315, 0.045, 0.56, 0.058, 0.09, NEGRO));  // tiras de pines
  for (let i = 0; i < 16; i++) caras.push(...cajaPoli(-0.17 + i * 0.04, 0.315, 0.095, 0.02, 0.02, 0.012, PIN));
  for (let i = 0; i < 13; i++) caras.push(...cajaPoli(-0.07 + i * 0.04, -0.315, 0.095, 0.02, 0.02, 0.012, PIN));
  caras.push(...cilindroPoli(-0.23, -0.12, 0, 0.11, 0.045, 0.3), ...cilindroPoli(-0.23, -0.24, 0, 0.11, 0.045, 0.3));                 // condensadores
  caras.push(...cajaPoli(0.41, 0.24, 0.018, 0.075, 0.075, 0.036, METAL), ...cilindroPoli(0.41, 0.24, 0.036, 0.062, 0.022, 0.8));      // reset
  [[0.36, 0.07], [0.36, 0.02], [0.44, 0.07]].forEach(([x, y]) => caras.push(...cajaPoli(x, y, 0.012, 0.038, 0.022, 0.022, 1)));       // LEDs

  const INC = 0.72, ci = Math.cos(INC), si = Math.sin(INC);                        // se acuesta un poco para ver la cara superior
  caras.forEach((f) => { f.v = f.v.map(([x, y, z]) => [x, y * ci + z * si, -y * si + z * ci]); });
  const S = Math.min(a * 0.74, 0.92);
  emitir(L, deCaras(caras, S, px * (estatico ? 1.3 : 1), Math.min(N, 20000), L.r), { px, S, estatico, punto: punto * (estatico ? 0.8 : 1) });
  return L.cerrar({ agit: 0.3, giro: estatico ? 0 : 4, leyenda: 'Electrónica e IoT · placa tipo Arduino' });
}

// PROYECTOS · 3) Datos: un fajo de hojas; la de encima, escrita en 1 y 0.
export function hojaBinaria(N, a, px, { estatico = false, punto = 2 } = {}) {
  const L = new Molde(N, a, 41), r = azar(77), W = 620, H = 820, E = 130;           // E = esquina doblada
  const [c, g] = lienzoDe(W, H);                                                  // blanco = dígito
  const cols = estatico ? 4 : 6, filas = estatico ? 5 : 7;
  g.fillStyle = '#fff'; g.font = `900 ${estatico ? 140 : 104}px Consolas, "Courier New", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let f = 0; f < filas; f++) for (let k = 0; k < cols; k++) { if (f < 1 && k >= cols - 2) continue; g.fillText(r() < 0.5 ? '0' : '1', (W / cols) * (k + 0.5), (H / filas) * (f + 0.5)); }
  const d = g.getImageData(0, 0, W, H).data;
  const tinta = (u, v) => {
    const x = u * W, y = (1 - v) * H;
    if (x - (W - E) > y) return -1;                                                 // esquina doblada: aquí no hay papel
    return d[(Math.min(H - 1, y | 0) * W + Math.min(W - 1, x | 0)) * 4 + 3] > 100 ? 1 : 0;
  };
  const w = 0.72, h = (w * H) / W, e = (E / W) * w, x1 = w / 2, y1 = h / 2;
  const hoja = (dx, dy, dz, tono, extra) => ({ v: [[-w / 2 + dx, -h / 2 + dy, dz], [w / 2 + dx, -h / 2 + dy, dz], [w / 2 + dx, h / 2 + dy, dz], [-w / 2 + dx, h / 2 + dy, dz]], tono, ...extra });
  const caras = [hoja(0.11, -0.07, -0.16, 0, { borde: 0.45 }), hoja(0.055, -0.035, -0.08, 0, { borde: 0.6 }), hoja(0, 0, 0, 0.16, { tex: tinta, borde: 1.1 }),
    { v: [[x1 - e, y1, 0.004], [x1 - e, y1 - e, 0.05], [x1, y1 - e, 0.004], [x1, y1 - e, 0.004]], tono: 0.45, borde: 1 }];  // la punta doblada
  const S = Math.min(a * 0.8, 0.9);
  emitir(L, deCaras(caras, S, px * (estatico ? 1.3 : 1), Math.min(N, 20000), L.r), { px, S, estatico, punto: punto * (estatico ? 0.8 : 1) });
  return L.cerrar({ agit: 0.3, giro: estatico ? 0 : 4, leyenda: 'Datos y estadística · hoja en binario' });
}

// PROYECTOS · 4) IA y automatización: un bot (como el emoji) y la palabra IA.
export function bot(N, a, px, { punto = 2 } = {}) {
  const L = new Molde(N, a, 51), [c, g] = lienzoDe(1180, 640);
  g.strokeStyle = '#000'; g.fillStyle = '#000'; g.lineWidth = 26; g.lineCap = 'round'; g.lineJoin = 'round';
  const caja = (x, y, w, h, rad, relleno) => { g.beginPath(); g.roundRect(x, y, w, h, rad); relleno ? g.fill() : g.stroke(); };
  caja(110, 150, 480, 420, 90);                                             // cabeza
  g.beginPath(); g.moveTo(350, 150); g.lineTo(350, 80); g.stroke();         // antena
  g.beginPath(); g.arc(350, 60, 36, 0, Math.PI * 2); g.fill();
  caja(34, 290, 48, 140, 22, true); caja(618, 290, 48, 140, 22, true);      // orejas
  g.beginPath(); g.arc(250, 310, 58, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(450, 310, 58, 0, Math.PI * 2); g.fill();
  caja(220, 440, 260, 70, 30);                                              // boca
  for (let x = 272; x < 460; x += 52) { g.beginPath(); g.moveTo(x, 440); g.lineTo(x, 510); g.stroke(); }
  g.font = '900 330px "Segoe UI", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('IA', 930, 370);
  muestrear(L, c, a, { punto });
  return L.cerrar({ agit: 0.4, leyenda: 'IA y automatización' });
}

// PROYECTOS · "Todos": las cuatro figuras en fila.
export function cuatroAreas(N, a, px, { punto = 2 } = {}) {
  const partes = [
    ['Diseño 3D', (n, sa) => texto3D(n, sa, px, { texto: 'Diseño\n3D', estatico: true, punto: punto * 0.85 })],
    ['Electrónica e IoT', (n, sa) => placa(n, sa, px, { estatico: true, punto })],
    ['Datos', (n, sa) => hojaBinaria(n, sa, px, { estatico: true, punto })],
    ['IA y automatización', (n, sa) => bot(n, sa, px, { punto: punto * 0.85 })],
  ];
  const L = new Molde(N, a, 61), cols = a < 1.3 ? 2 : 4, filas = 4 / cols, marcas = [];
  partes.forEach(([nombre, hacer], i) => {
    const n = Math.floor(N / 4), sa = (a / cols) / (1 / filas), f = hacer(n, sa * 0.94);
    const cx = -a / 2 + (a / cols) * ((i % cols) + 0.5), cy = 0.5 - (1 / filas) * (Math.floor(i / cols) + 0.5), k = (1 / filas) * 0.9;
    for (let p = 0; p < f.usados; p++) {
      if (!L.punto(cx + f.pos[p * 3] * k, cy + f.pos[p * 3 + 1] * k, 0, f.tam[p])) break;
      if (f.color && f.color[p * 4 + 3]) L.pintar(f.color[p * 4], f.color[p * 4 + 1], f.color[p * 4 + 2]);
    }
    marcas.push({ x: cx, y: cy - (0.5 / filas) + 0.01, texto: nombre });
  });
  return L.cerrar({ agit: 0.3, marcas, leyenda: 'Cuatro áreas · elige una abajo' });
}

// MODELOS 3D · Barras de parque (ilustrativo). Los tramos salen de data/barras.json.
export function barras(N, a, px, { modelo, punto = 2 } = {}) {
  const L = new Molde(N, a, 71), r = L.r, S = Math.min(0.5, a * 0.42), INC = 0.12, ROT = -0.5;
  const P = (x, y, z, t) => {
    const x1 = x * Math.cos(ROT) + z * Math.sin(ROT), z1 = -x * Math.sin(ROT) + z * Math.cos(ROT), y0 = y - 0.4;
    L.punto(x1 * S, (y0 * Math.cos(INC) - z1 * Math.sin(INC)) * S, (y0 * Math.sin(INC) + z1 * Math.cos(INC)) * S, t);
  };
  const largo = (t) => Math.hypot(t[3] - t[0], t[4] - t[1], t[5] - t[2]), total = modelo.tramos.reduce((s, t) => s + largo(t), 0);
  const nTubos = Math.min(N * 0.65, 9000);
  modelo.tramos.forEach((t) => {
    const n = Math.floor((nTubos * largo(t)) / total);
    for (let i = 0; i < n; i++) {
      const u = i / n, an = r() * Math.PI * 2, rad = t[6];
      P(t[0] + (t[3] - t[0]) * u + Math.cos(an) * rad, t[1] + (t[4] - t[1]) * u + Math.sin(an) * rad * 0.8, t[2] + (t[5] - t[2]) * u + Math.sin(an) * rad, punto * (0.7 + 0.6 * Math.max(0, Math.sin(an + 0.8))));
    }
  });
  const { ancho, fondo } = modelo.suelo;
  for (let i = 0; i < 2600; i++) P((r() - 0.5) * ancho, 0, (r() - 0.5) * fondo + 0.09, punto * 0.4);
  return L.cerrar({ agit: 0.25, giro: 4, leyenda: 'Barras de parque' });
}

// CERTIFICADOS · La imagen del certificado formada con puntos de color.
export function certificado(N, a, px, { img } = {}) {
  const L = new Molde(N, a, 81), ia = img.width / img.height;
  const h = Math.min(0.86, (0.92 * a) / ia), w = h * ia, n = Math.min(N, 24000);
  const cols = Math.round(Math.sqrt((n * w) / h)), filas = Math.floor(n / cols), paso = w / cols;
  const [c, g] = lienzoDe(cols, filas);
  g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, cols, filas);
  const d = g.getImageData(0, 0, cols, filas).data;
  for (let f = 0; f < filas; f++) for (let k = 0; k < cols; k++) {
    const i = (f * cols + k) * 4;
    if (L.punto(-w / 2 + (k + 0.5) * paso, h / 2 - (f + 0.5) * (h / filas), 0, paso * px * 1.45)) L.pintar(d[i] * 0.95, d[i + 1] * 0.95, d[i + 2] * 0.95);
  }
  return L.cerrar({ agit: 0.12 });
}

// CONTACTO · Un ícono de trazo (mismo dibujo SVG de la tarjeta) formado con puntos.
export function icono(N, a, px, { d, punto = 2 } = {}) {
  const L = new Molde(N, a, 91), [c, g] = lienzoDe(600, 600);
  g.scale(25, 25); g.lineWidth = 1.5; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(new Path2D(d));
  muestrear(L, c, a, { punto, caja: 0.78 });
  return L.cerrar({ agit: 0.4 });
}

// CONTACTO · La tarjeta que "se carga": borde y relleno; la onda de izquierda a derecha hace de barra.
export function carga(N, a, px, { punto = 2 } = {}) {
  const L = new Molde(N, a, 92), r = L.r, w = a * 0.98, hh = 0.9;
  for (let i = 0; i < 2600; i++) { const u = i / 2600; L.punto(-w / 2 + u * w, hh / 2, 0, punto); L.punto(-w / 2 + u * w, -hh / 2, 0, punto); }
  for (let i = 0; i < 260; i++) { const u = i / 260; L.punto(-w / 2, -hh / 2 + u * hh, 0, punto); L.punto(w / 2, -hh / 2 + u * hh, 0, punto); }
  for (let i = 0; i < 6500; i++) L.punto((r() - 0.5) * w, (r() - 0.5) * hh, 0, punto * 0.6);
  return L.cerrar({ agit: 0.35 });
}
