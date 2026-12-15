// Laboratorio: conecta los controles de laboratorio.html con el motor (js/particulas.js).
import { crearParticulas } from './particulas.js';
import * as F from './formas.js';

const $ = (s) => document.querySelector(s);
const num = (n, d = 0) => Number(n).toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d });

const celular = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
const nube = crearParticulas($('#nube'), { puntos: celular ? 20000 : 60000 });
if (!nube) { document.body.insertAdjacentHTML('afterbegin', '<p style="padding:2rem;position:relative;z-index:2">Este navegador no tiene WebGL2: no se pueden mostrar las partículas.</p>'); throw new Error('Sin WebGL2'); }
const escena = $('#escena');

// Datos de muestra para las figuras que se alimentan de datos ------------------------------
const FILAS = [
  { desde: '2020-06', hasta: '2021-12', etiqueta: 'Fila A' }, { desde: '2021-02', hasta: '2022-12', etiqueta: 'Fila B' },
  { desde: '2022-04', hasta: '2025-06', etiqueta: 'Fila C' }, { desde: '2025-09', hasta: '2026-09', etiqueta: 'Fila D' },
];
const GRUPOS = [{ nombre: 'Área 1', valor: 6 }, { nombre: 'Área 2', valor: 3 }, { nombre: 'Área 3', valor: 2 }, { nombre: 'Área 4', valor: 1 }];

// Imagen de muestra (se dibuja por código) hasta que cargues la tuya.
function imagenDemo() {
  const c = document.createElement('canvas'); c.width = 600; c.height = 600;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 600);
  const grad = g.createRadialGradient(300, 300, 20, 300, 300, 220);
  grad.addColorStop(0, '#222'); grad.addColorStop(1, '#bbb');
  g.fillStyle = grad; g.beginPath(); g.arc(300, 300, 220, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#000'; g.lineWidth = 22; g.beginPath(); g.arc(300, 300, 262, 0, Math.PI * 2); g.stroke();
  return c;
}
let imagen = imagenDemo();
$('#imagen').addEventListener('change', (e) => {
  const f = e.target.files[0]; if (!f) return;
  const url = URL.createObjectURL(f), img = new Image();
  img.onload = () => { imagen = img; URL.revokeObjectURL(url); mostrarFigura(); };
  img.onerror = () => { URL.revokeObjectURL(url); alert('No se pudo leer esa imagen.'); };
  img.src = url;
});

// Figuras: cada una devuelve la función que el motor llamará con (N, aspecto, alto_px, tamaño_punto).
// Los valores de los controles se leen DENTRO de la función, así "regenerar" siempre usa lo último.
const FIGURAS = {
  esfera: () => (N, a, px, p) => F.esfera(N, a, px, { punto: p }),
  engranaje: () => (N, a, px, p) => F.engranaje(N, a, px, { punto: p, dientes: +$('#dientes').value }),
  texto: () => (N, a, px, p) => F.texto(N, a, px, { texto: $('#texto').value || ' ', punto: p }),
  imagen: () => (N, a, px, p) => F.desdeImagen(N, a, px, { img: imagen, punto: p, invertir: $('#invertir').checked }),
  nudo: () => (N, a, px, p) => F.nudo3D(N, a, px, { punto: p }),
  reticula: () => (N, a, px, p) => F.reticula(N, a, px, { punto: p }),
  tiempo: () => (N, a, px, p) => F.lineaTiempo(N, a, px, { filas: FILAS, punto: p }),
  constelacion: () => (N, a, px, p) => F.constelacion(N, a, px, { grupos: GRUPOS, punto: p }),
  enjambre: () => (N, a, px, p) => F.enjambre(N, a, px, { punto: p }),
};

// Rótulos que acompañan a la figura (años, categorías…)
nube.alCambiar((forma, el) => {
  $('#fig').textContent = forma.leyenda;
  el.querySelectorAll('.rotulo').forEach((n) => n.remove());
  const a = el.clientWidth / el.clientHeight;
  forma.marcas.forEach((mk) => {
    const s = document.createElement('span');
    s.className = `rotulo${mk.izq ? ' izq' : ''}`; s.textContent = mk.texto; s.setAttribute('aria-hidden', 'true');
    s.style.left = `${((mk.x / a + 0.5) * 100).toFixed(2)}%`; s.style.top = `${((0.5 - mk.y) * 100).toFixed(2)}%`;
    el.append(s);
  });
});

function mostrarFigura() { nube.irA(escena, FIGURAS[$('#figura').value]()); }
function actualizarFilas() {
  const f = $('#figura').value;
  $('#fila-texto').hidden = f !== 'texto';
  $('#fila-dientes').hidden = f !== 'engranaje';
  $('#fila-imagen').hidden = $('#fila-invertir').hidden = f !== 'imagen';
}

// Controles ---------------------------------------------------------------------------------
const NMAX = nube.NMAX;
const nDesde = (v) => Math.round(1000 * Math.pow(NMAX / 1000, v / 100)); // escala logarítmica: 1 000 … NMAX
// [id del control, nombre del parámetro, conversión, formato de la lectura, necesita regenerar]
const PARAMS = [
  ['duracion', 'duracion', (v) => v / 10, (x) => `${num(x, 1)} s`],
  ['banda', 'banda', (v) => v / 100, (x) => num(x, 2)],
  ['vuelo', 'vuelo', (v) => +v, (x) => `${num(x)} px`],
  ['respira', 'respira', (v) => v / 10, (x) => `${num(x, 1)} px`],
  ['giro', 'giroPlano', (v) => v / 100, (x) => `${num(x, 2)} rad/s`],
  ['empuje', 'empuje', (v) => v / 10, (x) => num(x, 1)],
  ['radio', 'radio', (v) => +v, (x) => `${num(x)} px`],
  ['tam', 'tam', (v) => v / 100, (x) => `${num(x, 1)}×`, true],
];
for (const [id, clave, conv, fmt, regenera] of PARAMS) {
  const el = $(`#${id}`), salida = $(`#o-${id}`);
  const aplicar = () => { const x = conv(el.value); salida.textContent = fmt(x); nube.setParametros({ [clave]: x }); if (regenera) nube.regenerar(false); pintarConfig(); };
  el.addEventListener('input', aplicar); aplicar();
}
$('#modo').addEventListener('change', () => { nube.setParametros({ modo: +$('#modo').value }); pintarConfig(); });
$('#temp').addEventListener('input', () => { const t = $('#temp').value / 100; $('#o-temp').textContent = num(t, 2); nube.setTemperatura(t); pintarConfig(); });
$('#forzarTemp').addEventListener('change', () => { nube.setParametros({ forzarTemp: $('#forzarTemp').checked }); nube.regenerar(false); pintarConfig(); });
$('#n').addEventListener('input', () => { const n = nDesde($('#n').value); nube.setPuntos(n); $('#o-n').textContent = num(nube.N); nube.regenerar(false); pintarConfig(); });
$('#dientes').addEventListener('input', () => { $('#o-dientes').textContent = $('#dientes').value; nube.regenerar(true); pintarConfig(); });
$('#texto').addEventListener('input', () => { nube.regenerar(true); pintarConfig(); });
$('#invertir').addEventListener('change', () => nube.regenerar(true));
$('#figura').addEventListener('change', () => { actualizarFilas(); mostrarFigura(); pintarConfig(); });

// Ver la transición: va al enjambre (sin forma) y vuelve a la figura elegida.
let tRep = 0;
$('#repetir').addEventListener('click', () => {
  clearTimeout(tRep);
  nube.irA(escena, FIGURAS.enjambre());
  tRep = setTimeout(mostrarFigura, nube.parametros.duracion * 1000 + 600);
});

// Configuración exportable: es lo que me puedes pasar para reproducir lo que ves.
function config() {
  const p = nube.parametros, f = $('#figura').value;
  return {
    figura: f,
    ...(f === 'texto' ? { texto: $('#texto').value } : {}),
    ...(f === 'engranaje' ? { dientes: +$('#dientes').value } : {}),
    particulas: nube.N, tamano: +p.tam.toFixed(2),
    transicion: { tipo: nube.MODOS[p.modo], duracion_s: +p.duracion.toFixed(1), ancho_frente: +p.banda.toFixed(2), dispersion_px: p.vuelo },
    movimiento: { respiracion_px: +p.respira.toFixed(1), temperatura: +($('#temp').value / 100).toFixed(2), todas_obedecen_temperatura: p.forzarTemp, giro_plano_rad_s: +p.giroPlano.toFixed(2) },
    puntero: { fuerza: +p.empuje.toFixed(1), radio_px: p.radio },
  };
}
function pintarConfig() { $('#config').textContent = JSON.stringify(config(), null, 2); $('#st-n').textContent = `${num(nube.N)} puntos`; }
$('#copiar').addEventListener('click', async () => {
  const b = $('#copiar'), txt = JSON.stringify(config(), null, 2);
  try { await navigator.clipboard.writeText(txt); b.textContent = '¡Copiado!'; } catch { b.textContent = 'Selecciona y copia el texto de abajo'; }
  setTimeout(() => { b.textContent = 'Copiar configuración'; }, 1800);
});

// Arranque. Valor inicial del slider de cantidad: ~20 000 (8 000 en celular).
const v0 = Math.round((Math.log((celular ? 8000 : 20000) / 1000) / Math.log(NMAX / 1000)) * 100);
$('#n').value = v0; nube.setPuntos(nDesde(v0)); $('#o-n').textContent = num(nube.N);
actualizarFilas(); mostrarFigura(); nube.arrancar(); pintarConfig();

// FPS aproximados (media móvil)
let ult = performance.now(), ema = 60;
(function medir(t) { const dt = t - ult; ult = t; if (dt > 0) ema += (1000 / dt - ema) * 0.05; requestAnimationFrame(medir); })(ult);
setInterval(() => { $('#st-fps').textContent = `${Math.round(ema)} fps`; }, 500);
window.__nube = nube;
