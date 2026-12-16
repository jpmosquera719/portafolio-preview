// Formas: cada función recibe (N, a, px, punto) y devuelve dónde va cada punto.
//   N     cuántos puntos hay en la nube
//   a     aspecto del escenario (ancho / alto)
//   px    alto del escenario en píxeles (sirve para que el punto no sea más grande que la separación)
//   punto tamaño base del punto en px
// Coordenadas normalizadas: x en [-a/2, a/2], y en [-0.5, 0.5] (y hacia arriba), z libre.
// Los puntos que una forma no usa quedan "apagados" (tamaño 0): un dato de 84 se dibuja con 84 puntos.

export function azar(semilla) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r) => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const ORO = Math.PI * (3 - Math.sqrt(5));

export class Molde {
  constructor(N, a, semilla = 7) {
    this.N = N; this.a = a; this.i = 0; this.r = azar(semilla);
    this.pos = new Float32Array(N * 3); this.tam = new Float32Array(N);
  }
  get libres() { return this.N - this.i; }
  punto(x, y, z = 0, t = 2) {
    if (this.i >= this.N) return false;
    const k = this.i++;
    this.pos[k * 3] = x; this.pos[k * 3 + 1] = y; this.pos[k * 3 + 2] = z; this.tam[k] = t;
    return true;
  }
  pintar(r, g, b) { (this.color ||= new Uint8Array(this.N * 4)).set([r, g, b, 255], (this.i - 1) * 4); } // color propio del último punto
  latir(fase = 1) { (this.fx ||= new Float32Array(this.N))[this.i - 1] = fase; }                        // el último punto late
  cerrar(meta = {}) {
    const { r, a } = this;
    for (let k = this.i; k < this.N; k++) { // polvo invisible
      this.pos[k * 3] = (r() - 0.5) * a; this.pos[k * 3 + 1] = r() - 0.5; this.pos[k * 3 + 2] = 0; this.tam[k] = 0;
    }
    return { pos: this.pos, tam: this.tam, usados: this.i,
      agit: meta.agit ?? 1, temp: meta.temp ?? 0, giro: meta.giro ?? 0, leyenda: meta.leyenda ?? '', marcas: meta.marcas ?? [], color: this.color || null, fx: this.fx || null };
  }
}
const marco = (a, m = 0.08) => ({ w: a - m * 2 * Math.min(1, a), h: 1 - m * 2 });

// ---------------------------------------------------------------------------
// 1. Esfera: globo de puntos con paralelos, meridianos y un anillo orbital. Gira.
export function esfera(N, a, px, { punto = 2 } = {}) {
  const L = new Molde(N, a, 2026);
  const R = Math.min(0.4, a * 0.4);
  const P = (lat, lon, t, r = R) => L.punto(r * Math.cos(lat) * Math.sin(lon), r * Math.sin(lat), r * Math.cos(lat) * Math.cos(lon), t);
  for (let m = 0; m < 16; m++) for (let k = 1; k < 44; k++) P(-Math.PI / 2 + (k / 44) * Math.PI, (m / 16) * Math.PI * 2, punto * 0.55);
  for (let p = -3; p <= 3; p++) {
    const lat = (p * 20 * Math.PI) / 180, n = Math.round(160 * Math.cos(lat));
    for (let k = 0; k < n; k++) P(lat, (k / n) * Math.PI * 2, punto * 0.5);
  }
  const Ra = R * 1.34;
  for (let k = 0; k < 520; k++) P(0, (k / 520) * Math.PI * 2, punto * 0.6, Ra);
  const piel = Math.min(L.libres, 6500);
  for (let i = 0; i < piel; i++) {
    const y = 1 - (2 * (i + 0.5)) / piel;
    P(Math.asin(y), i * ORO, punto * (0.3 + 0.5 * ((i * 7) % 10) / 10), R * 0.995);
  }
  return L.cerrar({ agit: 0.7, giro: 1, leyenda: `${L.i.toLocaleString('es-CO')} puntos · esfera` });
}

// ---------------------------------------------------------------------------
// 2. Texto -> puntos. Se dibuja el texto en un canvas oculto y se muestrean los píxeles encendidos.
//    El mismo método sirve para un logo o una foto (ver desdeImagen).
export function texto(N, a, px, { texto: t = 'Hola', punto = 2, fuente = '800 {s}px "Segoe UI", system-ui, sans-serif' } = {}) {
  const L = new Molde(N, a, 99);
  const lineas = String(t).split('\n');
  const W = 1200, H = Math.max(200, Math.round(W / Math.max(a, 0.3)));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  let s = H * 0.7 / lineas.length;
  g.font = fuente.replace('{s}', s); // se encoge hasta caber en el 86 % del ancho
  const ancho = Math.max(...lineas.map((l) => g.measureText(l).width));
  if (ancho > W * 0.86) { s *= (W * 0.86) / ancho; g.font = fuente.replace('{s}', s); }
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  lineas.forEach((l, k) => g.fillText(l, W / 2, H / 2 + (k - (lineas.length - 1) / 2) * s * 1.05));
  return desdeCanvas(L, g, W, H, a, punto, { leyenda: `“${lineas.join(' ')}”`, agit: 0.8 });
}

// 3. Imagen -> puntos (tamaño según oscuridad = semitono). `img` es un <img> o <canvas> ya cargado.
export function desdeImagen(N, a, px, { img, punto = 2, invertir = false } = {}) {
  const L = new Molde(N, a, 4);
  const W = 700, H = Math.round(W * (img.height / img.width));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, W, H);
  return desdeCanvas(L, g, W, H, a, punto, { luz: true, invertir, leyenda: 'imagen', agit: 0.8 });
}

function desdeCanvas(L, g, W, H, a, punto, { luz = false, invertir = false, leyenda = '', agit = 1 } = {}) {
  const d = g.getImageData(0, 0, W, H).data;
  const cand = []; // [x, y, tinta]
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    const k = (y * W + x) * 4;
    let v = luz ? (0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]) / 255 * (d[k + 3] / 255) : d[k + 3] / 255;
    if (luz && !invertir) v = 1 - v;
    if (v > 0.12) cand.push([x, y, v]);
  }
  const r = L.r;
  for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
  const alto = Math.min(0.92, (0.92 * a) / (W / H)), ancho = alto * (W / H);
  const usar = Math.min(L.N, cand.length);
  for (let i = 0; i < usar; i++) {
    const [x, y, v] = cand[i];
    L.punto(((x + r() * 2) / W - 0.5) * ancho, (0.5 - (y + r() * 2) / H) * alto, 0, punto * (luz ? 0.4 + 1.6 * v : 1));
  }
  return L.cerrar({ agit, leyenda: `${L.i.toLocaleString('es-CO')} puntos · ${leyenda}` });
}

// ---------------------------------------------------------------------------
// 4. Línea de tiempo: un punto por mes de experiencia, una fila por cargo (el dato ES la figura).
//    filas: [{ desde: 'YYYY-MM', hasta: 'YYYY-MM', etiqueta }]
export function lineaTiempo(N, a, px, { filas, enCurso = [], punto = 2 } = {}) {
  const L = new Molde(N, a, 718);
  const meses = (s) => { const [y, m] = s.split('-').map(Number); return y * 12 + (m - 1); };
  const hoy = new Date().getFullYear() * 12 + new Date().getMonth(), FUTURO = enCurso.length ? 7 : 0;
  const ini = Math.min(...filas.map((f) => meses(f.desde)));
  const fin = Math.max(...filas.map((f) => meses(f.hasta)), ...enCurso.map(() => hoy + FUTURO));
  const nFilas = filas.length + enCurso.length;
  const w = a * 0.92, h = 0.8, span = Math.max(1, fin - ini + 1);
  const paso = Math.min(w / span, h / (nFilas + 0.5));
  const x0 = -(span * paso) / 2;
  const trabajados = new Set(); // meses distintos (dos cargos a la vez no cuentan doble)
  const marcas = [];
  // El rótulo va sobre la fila; si la fila queda muy a la derecha se alinea por su final, para no salirse.
  function rotular(f, d, h2, y, extra = '') {
    const xi = x0 + (d - ini) * paso, xf = x0 + (h2 - ini + 1) * paso, derecha = xi > a * 0.2;
    marcas.push({ x: derecha ? xf : xi, y: y + 0.055, texto: f.etiqueta + extra, izq: !derecha, der: derecha, icono: f.icono });
  }
  filas.forEach((f, k) => {
    const y = h / 2 - (k + 0.5) * (h / nFilas);
    for (let m = meses(f.desde); m <= meses(f.hasta); m++) { L.punto(x0 + (m - ini + 0.5) * paso, y, 0, Math.min(punto * 2.1, paso * px * 0.8)); trabajados.add(m); }
    rotular(f, meses(f.desde), meses(f.hasta), y);
  });
  enCurso.forEach((f, j) => {                               // lo que se está haciendo: meses cursados + estela que avanza
    const y = h / 2 - (filas.length + j + 0.5) * (h / nFilas), d = meses(f.desde), t = Math.min(punto * 2.1, paso * px * 0.8);
    const r = L.r, grueso = paso * 1.25;
    for (let m = d; m <= hoy; m++) for (let k = 0; k < 170; k++) { const an = r() * Math.PI * 2, q = Math.sqrt(r()) * grueso * 0.55; L.punto(x0 + (m - ini + 0.5) * paso + Math.cos(an) * q, y + Math.sin(an) * q, 0, punto * 1.15); } // meses ya cursados: macizos
    for (let m = hoy + 1; m <= hoy + FUTURO; m++) for (let k = 0; k < 14; k++) { const an = (k / 14) * Math.PI * 2; L.punto(x0 + (m - ini + 0.5) * paso + Math.cos(an) * grueso * 0.42, y + Math.sin(an) * grueso * 0.42, 0, punto * 0.8); } // por construir: solo el contorno
    for (let k = 0; k < 900; k++) { const m = k % 5 === 0 ? d + Math.floor(r() * (hoy - d + 1)) : hoy + (r() < 0.75 ? 0 : 1); L.punto(x0 + (m - ini + 0.5) * paso + (r() - 0.5) * grueso * 0.6, y + (r() - 0.5) * grueso * 0.6, 0, punto * (1.1 + r() * 0.8)); L.latir(-(0.001 + r())); } // energía que llega y construye
    marcas.push({ x: x0 + (d - ini - 2.5) * paso, y, texto: f.etiqueta + ' · en curso', der: true, icono: f.icono }); // a la izquierda: la energía no lo tapa
  });
  for (let m = ini - (ini % 12) + 12; m <= Math.min(fin, hoy); m += 12) { // marcas de año: columna de puntos finos y su rótulo
    const x = x0 + (m - ini) * paso;
    for (let k = 0; k < 40; k++) L.punto(x, h / 2 - (k / 39) * h, 0, punto * 0.4);
    marcas.push({ x, y: -h / 2 - 0.06, texto: String(Math.floor(m / 12)) });
  }
  return L.cerrar({ agit: 0.35, marcas, leyenda: `${trabajados.size} meses trabajando · 1 punto = 1 mes en cada cargo${enCurso.length ? ' · maestría en curso' : ''}` });
}

// 5. Constelación: una mini-galaxia por categoría, tamaño según cuántos proyectos tiene.
//    grupos: [{ nombre, valor }]
export function constelacion(N, a, px, { grupos, punto = 2 } = {}) {
  const L = new Molde(N, a, 34);
  const { w, h } = marco(a, 0.1);
  const n = grupos.length, max = Math.max(...grupos.map((g) => g.valor));
  const cols = Math.max(1, Math.round(Math.sqrt((n * w) / h))), filas = Math.ceil(n / cols);
  const celda = Math.min(w / cols, h / filas);
  const total = Math.min(N, 9000);
  const suma = grupos.reduce((s, g) => s + Math.sqrt(g.valor), 0);
  const marcas = [];
  grupos.forEach((g, i) => {
    const cx = -(cols - 1) * celda / 2 + (i % cols) * celda, cy = (filas - 1) * celda / 2 - Math.floor(i / cols) * celda;
    const R = celda * 0.44 * Math.sqrt(g.valor / max), P = Math.floor((total * Math.sqrt(g.valor)) / suma);
    for (let k = 0; k < P; k++) {
      const rr = Math.sqrt(k / P) * R, ang = k * ORO + i, brazo = Math.sin(ang * 2 + rr * 18) * 0.08 * R;
      L.punto(cx + Math.cos(ang) * (rr + brazo), cy + Math.sin(ang) * (rr + brazo), 0, punto * (1.25 - 0.7 * (k / P)));
    }
    marcas.push({ x: cx, y: cy - celda * 0.5, texto: `${g.nombre} · ${g.valor}` });
  });
  return L.cerrar({ agit: 1.2, marcas, leyenda: `${n} áreas · ${grupos.reduce((s, g) => s + g.valor, 0)} proyectos` });
}

// 6. Nudo toroidal 3D (para la sección de modelos 3D). Se sombrea con una luz falsa y gira.
export function nudo3D(N, a, px, { punto = 2 } = {}) {
  const L = new Molde(N, a, 3), r = L.r;
  const S = Math.min(0.3, a * 0.3), tubo = S * 0.2, n = Math.min(N, 12000);
  const curva = (u) => { const rr = 2 + Math.cos(3 * u); return [rr * Math.cos(2 * u) / 3, rr * Math.sin(2 * u) / 3, -Math.sin(3 * u) / 3]; };
  const cruz = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
  for (let i = 0; i < n; i++) {
    const u = (i / n) * Math.PI * 2, c0 = curva(u), c1 = curva(u + 0.01);
    const T = norm([c1[0] - c0[0], c1[1] - c0[1], c1[2] - c0[2]]);
    const B = norm(cruz(T, [0, 0, 1])), Nn = cruz(B, T);       // base ortonormal alrededor de la curva
    const ang = r() * Math.PI * 2, rad = tubo * (0.8 + 0.2 * r());
    const o = [0, 1, 2].map((k) => Math.cos(ang) * B[k] + Math.sin(ang) * Nn[k]);
    const luz = Math.max(0, -0.5 * o[0] + 0.6 * o[1] + 0.6 * o[2]);
    L.punto(c0[0] * S * 1.45 + o[0] * rad, c0[1] * S * 1.45 + o[1] * rad, c0[2] * S * 1.45 + o[2] * rad, punto * (0.35 + 1.2 * luz));
  }
  return L.cerrar({ agit: 0.6, giro: 1, leyenda: `${L.i.toLocaleString('es-CO')} puntos · nudo 3D` });
}

// 7. Retícula hexagonal que la TEMPERATURA desordena (slider).
export function reticula(N, a, px, { punto = 2 } = {}) {
  const L = new Molde(N, a, 300);
  const objetivo = Math.min(N, 2400), { w, h } = marco(a, 0.08);
  const paso = Math.sqrt((w * h) / objetivo);
  const cols = Math.floor(w / paso), filas = Math.floor(h / (paso * 0.866));
  for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++)
    L.punto(-w / 2 + c * paso + (f % 2 ? paso / 2 : 0), -h / 2 + f * paso * 0.866, 0, Math.min(punto * 1.3, paso * px * 0.5));
  return L.cerrar({ agit: 0.15, temp: 1, leyenda: `${L.i.toLocaleString('es-CO')} puntos · retícula` });
}

// 8. Enjambre: bandadas sueltas, sin orden. Sirve de "estado de reposo" o de contraste.
export function enjambre(N, a, px, { punto = 2 } = {}) {
  const L = new Molde(N, a, 2026), r = L.r, B = 9, total = Math.min(N, 6000), { w, h } = marco(a, 0.14);
  for (let b = 0; b < B; b++) {
    const cx = (r() - 0.5) * w, cy = (r() - 0.5) * h, ang = r() * Math.PI, ex = 0.04 + r() * 0.08, ey = 0.015 + r() * 0.03;
    for (let i = 0; i < total / B; i++) {
      const u = gauss(r) * ex, v = gauss(r) * ey;
      L.punto(cx + u * Math.cos(ang) - v * Math.sin(ang), cy + u * Math.sin(ang) + v * Math.cos(ang), 0, punto * (0.7 + r() * 0.7));
    }
  }
  return L.cerrar({ agit: 9, leyenda: 'enjambre' });
}

// 9. Engranaje: contorno dentado + cuerpo con orificios de aligeramiento. Gira EN EL PLANO (giro: 2).
//    Ejemplo de cómo se construye una figura a partir de geometría: contorno (curva paramétrica),
//    relleno (anillos concéntricos) y detalles (se descartan puntos dentro de los orificios).
export function engranaje(N, a, px, { punto = 2, dientes = 14, orificios = 6 } = {}) {
  const L = new Molde(N, a, 8), r = L.r;
  const R = Math.min(0.4, a * 0.4), Rr = R * 0.84, Rhub = R * 0.2, Rcubo = R * 0.34;
  const diente = (ang) => {                         // 0 = fondo del diente, 1 = punta
    const s = (((ang * dientes) / (Math.PI * 2)) % 1 + 1) % 1;
    const sub = Math.min(1, Math.max(0, (s - 0.06) / 0.14)), baja = Math.min(1, Math.max(0, (s - 0.46) / 0.14));
    return sub * sub * (3 - 2 * sub) * (1 - baja * baja * (3 - 2 * baja));
  };
  const radio = (ang) => Rr + (R - Rr) * diente(ang);
  const cxO = R * 0.6, rO = R * 0.115;              // posición y tamaño de los orificios
  const enOrificio = (x, y) => {
    for (let k = 0; k < orificios; k++) {
      const an = (k / orificios) * Math.PI * 2 + 0.2;
      if (Math.hypot(x - Math.cos(an) * cxO, y - Math.sin(an) * cxO) < rO * 1.12) return true;
    }
    return false;
  };
  const contorno = Math.min(Math.floor(N * 0.3), 4200);
  for (let i = 0; i < contorno; i++) { const an = (i / contorno) * Math.PI * 2, rr = radio(an); L.punto(Math.cos(an) * rr, Math.sin(an) * rr, 0, punto * 1.5); }
  for (let i = 0; i < 360; i++) { const an = (i / 360) * Math.PI * 2; L.punto(Math.cos(an) * Rhub, Math.sin(an) * Rhub, 0, punto * 1.2); } // borde del eje
  for (let k = 0; k < orificios; k++) {              // borde de cada orificio
    const an = (k / orificios) * Math.PI * 2 + 0.2;
    for (let i = 0; i < 90; i++) { const b = (i / 90) * Math.PI * 2; L.punto(Math.cos(an) * cxO + Math.cos(b) * rO, Math.sin(an) * cxO + Math.sin(b) * rO, 0, punto * 1.1); }
  }
  // relleno: anillos concéntricos con la separación que permite el presupuesto de puntos
  const area = Math.PI * (Rr * Rr - Rhub * Rhub), paso = Math.sqrt(area / Math.max(500, L.libres * 0.9));
  for (let rho = Rhub + paso; rho < Rr - paso * 0.5; rho += paso) {
    const n = Math.max(6, Math.round((Math.PI * 2 * rho) / paso)), off = r() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const an = off + (i / n) * Math.PI * 2, x = Math.cos(an) * rho, y = Math.sin(an) * rho;
      if (enOrificio(x, y)) continue;
      L.punto(x, y, 0, punto * (rho < Rcubo ? 1.0 : 0.7));
    }
  }
  return L.cerrar({ agit: 0.5, giro: 2, leyenda: `${L.i.toLocaleString('es-CO')} puntos · engranaje de ${dientes} dientes` });
}
