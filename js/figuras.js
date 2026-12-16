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

// PROYECTOS · 1) "Diseño 3D" con volumen: cara de adelante, cara de atrás y costados.
export function texto3D(N, a, px, { texto = 'Diseño 3D', punto = 2, giro = 4 } = {}) {
  const L = new Molde(N, a, 21), lineas = texto.split('\n');
  const [c, g] = lienzoDe(1100, lineas.length > 1 ? 760 : 320);
  g.font = '900 230px "Segoe UI", system-ui, sans-serif';
  const ancho = Math.max(...lineas.map((l) => g.measureText(l).width)), s = Math.min(230, (230 * 1000) / ancho);
  g.font = `900 ${s}px "Segoe UI", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  lineas.forEach((l, k) => g.fillText(l, c.width / 2, c.height / 2 + (k - (lineas.length - 1) / 2) * s * 1.1));
  const fondo = 0.11;                                      // grosor de las letras
  muestrear(L, c, a, { punto, caja: 0.8, z: (r) => { const u = r(); return u < 0.5 ? { z: fondo, t: 1.25 } : u < 0.66 ? { z: -fondo, t: 0.8 } : { z: (r() - 0.5) * 2 * fondo, t: 0.75 }; } });
  if (!giro) for (let i = 0; i < L.i; i++) { L.pos[i * 3] += L.pos[i * 3 + 2] * 0.45; L.pos[i * 3 + 1] += L.pos[i * 3 + 2] * 0.3; } // en miniatura: profundidad fija
  return L.cerrar({ agit: 0.25, giro, leyenda: 'Diseño 3D' });
}

// PROYECTOS · 2) Placa electrónica low poly (tipo Arduino), hecha con cajas y aros.
export function placa(N, a, px, { punto = 2, giro = 4 } = {}) {
  const L = new Molde(N, a, 31), r = L.r;
  const S = Math.min(0.82, a * 0.78), INC = 0.62, c = Math.cos(INC), s = Math.sin(INC);
  const P = (u, v, w, t) => L.punto(u * S, (v * c + w * s) * S, (-v * s + w * c) * S, punto * t * 1.55); // placa inclinada hacia atrás
  const linea = (p, q, t = 1, paso = 0.0085) => { const n = Math.max(2, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / paso)); for (let i = 0; i <= n; i++) P(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n, p[2] + (q[2] - p[2]) * i / n, t); };
  const caja = (cx, cy, w, h, z0, z1, t = 1, relleno = 0) => {
    const e = [[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]];
    e.forEach(([x, y], i) => { const [x2, y2] = e[(i + 1) % 4]; linea([x, y, z1], [x2, y2, z1], t); linea([x, y, z0], [x2, y2, z0], t * 0.6); linea([x, y, z0], [x, y, z1], t * 0.8); });
    for (let i = 0; i < w * h * relleno; i++) P(cx + (r() - 0.5) * w, cy + (r() - 0.5) * h, z1, t * 0.55);
  };
  const aro = (cx, cy, rad, z, t = 1) => { for (let i = 0; i < 46; i++) { const an = (i / 46) * Math.PI * 2; P(cx + Math.cos(an) * rad, cy + Math.sin(an) * rad, z, t); } };
  caja(0, 0, 1.0, 0.68, -0.025, 0, 1.25, 4200);                                     // la tarjeta
  caja(-0.45, 0.17, 0.2, 0.17, 0, 0.11, 1.2, 14000);                                 // puerto USB
  caja(-0.44, -0.2, 0.17, 0.13, 0, 0.09, 1.1, 9000);                                 // conector de energía
  caja(0.12, -0.09, 0.42, 0.11, 0.018, 0.065, 1.25, 7000);                           // microcontrolador
  for (let i = 0; i < 14; i++) { const x = -0.07 + i * 0.029; linea([x, -0.035, 0.035], [x, -0.005, 0], 0.9); linea([x, -0.145, 0.035], [x, -0.175, 0], 0.9); }
  caja(-0.14, 0.12, 0.11, 0.11, 0, 0.035, 1, 6000);                                  // chip pequeño
  caja(0.1, 0.285, 0.62, 0.045, 0, 0.06, 1); caja(0.14, -0.285, 0.54, 0.045, 0, 0.06, 1); // tiras de pines
  for (let i = 0; i < 16; i++) caja(-0.19 + i * 0.038, 0.285, 0.012, 0.012, 0.06, 0.1, 1.2);
  for (let i = 0; i < 13; i++) caja(-0.1 + i * 0.04, -0.285, 0.012, 0.012, 0.06, 0.1, 1.2);
  [[-0.24, -0.12], [-0.24, -0.23]].forEach(([x, y]) => { aro(x, y, 0.038, 0, 1); aro(x, y, 0.038, 0.085, 1.3); }); // condensadores
  [[-0.46, 0.3], [0.46, 0.3], [0.46, -0.3], [-0.2, -0.3]].forEach(([x, y]) => aro(x, y, 0.022, 0.002, 1.1));       // huecos de montaje
  [[0.34, 0.14], [0.34, 0.09], [0.42, 0.14]].forEach(([x, y]) => { for (let i = 0; i < 40; i++) { P(x + (r() - 0.5) * 0.03, y + (r() - 0.5) * 0.018, 0.012, 1.7); } }); // LED
  [[[-0.34, 0.17], [-0.22, 0.17], [-0.19, 0.14]], [[-0.14, 0.06], [-0.14, -0.02], [-0.09, -0.07]], [[0.34, -0.09], [0.42, -0.09], [0.42, -0.24]], [[0.2, 0.26], [0.2, 0.1], [0.14, -0.02]]]
    .forEach((pista) => pista.slice(1).forEach((q, i) => linea([...pista[i], 0.003], [...q, 0.003], 0.6)));
  return L.cerrar({ agit: 0.2, giro, leyenda: 'Electrónica e IoT · placa tipo Arduino' });
}

// PROYECTOS · 3) Datos: una hoja con 1 y 0.
export function hojaBinaria(N, a, px, { punto = 2 } = {}) {
  const L = new Molde(N, a, 41), [c, g] = lienzoDe(640, 800), r = azar(77);
  g.strokeStyle = '#000'; g.fillStyle = '#000'; g.lineWidth = 18; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(40, 20); g.lineTo(470, 20); g.lineTo(600, 150); g.lineTo(600, 780); g.lineTo(40, 780); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(470, 20); g.lineTo(470, 150); g.lineTo(600, 150); g.stroke();
  g.font = '800 62px Consolas, "Courier New", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let f = 0; f < 9; f++) for (let k = 0; k < 9; k++) { if (f < 2 && k > 6) continue; g.fillText(r() < 0.5 ? '0' : '1', 98 + k * 56, 105 + f * 74); }
  muestrear(L, c, a, { punto });
  return L.cerrar({ agit: 0.3, leyenda: 'Datos y estadística · 1 y 0' });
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
    ['Diseño 3D', (n, sa) => texto3D(n, sa, px, { texto: 'Diseño\n3D', punto: punto * 0.85, giro: 0 })],
    ['Electrónica e IoT', (n, sa) => placa(n, sa, px, { punto: punto * 0.7, giro: 0 })],
    ['Datos', (n, sa) => hojaBinaria(n, sa, px, { punto: punto * 0.85 })],
    ['IA y automatización', (n, sa) => bot(n, sa, px, { punto: punto * 0.85 })],
  ];
  const L = new Molde(N, a, 61), cols = a < 1.3 ? 2 : 4, filas = 4 / cols, marcas = [];
  L.fx = new Float32Array(N);
  partes.forEach(([nombre, hacer], i) => {
    const n = Math.floor(N / 4), sa = (a / cols) / (1 / filas), f = hacer(n, sa * 0.94);
    const cx = -a / 2 + (a / cols) * ((i % cols) + 0.5), cy = 0.5 - (1 / filas) * (Math.floor(i / cols) + 0.5), k = (1 / filas) * 0.9;
    for (let p = 0; p < f.usados; p++) {
      if (!L.punto(cx + f.pos[p * 3] * k, cy + f.pos[p * 3 + 1] * k, 0, f.tam[p])) break;
      if (f.fx && f.fx[p]) L.latir(f.fx[p]);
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
