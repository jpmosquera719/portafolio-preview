// Arranque: carga los datos, pinta las secciones y conecta la nube de partículas a cada escenario.
import { crearParticulas } from './particulas.js';
import * as F from './formas.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fmtT = (t) => t.toFixed(2).replace('.', ',');

// h('div', {class:'x'}, hijo1, 'texto') -> nodo. Todo el texto entra como textContent (nada de innerHTML).
function h(tag, attrs = {}, ...hijos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  hijos.flat().forEach((c) => c != null && el.append(c.nodeType ? c : document.createTextNode(c)));
  return el;
}

const datos = await fetch('data/perfil.json').then((r) => r.json());
const P = datos.persona;

// Con ?demo=1 se suman los ejemplos (modelo 3D, PDF, video) para ver la página "llena". Sin eso, solo tus datos.
if (new URLSearchParams(location.search).has('demo')) {
  const ej = await fetch('data/ejemplos.json').then((r) => r.json());
  datos.proyectos.push(...ej.proyectos); datos.certificados.unshift(...ej.certificados); datos.videos.unshift(...ej.videos);
}

// Acepta el ID ("aqz-KE-bpKQ") o cualquier enlace de YouTube (watch?v=, youtu.be/, /embed/, /shorts/).
function idYoutube(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{11})/);
  return m ? m[1] : (/^[\w-]{11}$/.test(s) ? s : '');
}

// ---------------------------------------------------------------------------
// Contenido
// ---------------------------------------------------------------------------
$('#h-titular').textContent = P.titular;
$('#anio').textContent = new Date().getFullYear();
$('#perfil-texto').append(...P.resumen.map((t) => h('p', {}, t)));
$('#perfil-datos').append(...[P.ubicacion, ...datos.idiomas.map((i) => `${i.idioma}: ${i.nivel}`), datos.formacion[0].titulo.split(' con ')[0]].map((t) => h('li', {}, t)));

$('#exp-lista').append(...datos.experiencia.map((e) => h('li', {},
  h('div', { class: 'cuando' }, e.periodo),
  h('div', {}, h('h3', {}, e.cargo), h('p', { class: 'org' }, `${e.org} · ${e.lugar}`),
    e.logros.length ? h('ul', {}, e.logros.map((l) => h('li', {}, l))) : null))));

$('#competencias').append(...datos.competencias.map((c) => h('div', {}, h('h3', {}, c.grupo), h('p', {}, c.items.join(' · ')))));

$('#contacto-lista').append(...[
  ['Correo', P.correo, `mailto:${P.correo}`],
  P.telefono ? ['WhatsApp', P.telefono, `https://wa.me/${P.telefono.replace(/\D/g, '')}`] : null, // el teléfono no está en perfil.json a propósito
  ['LinkedIn', 'juanpablomosquerapascuas', P.linkedin],
  ['Documentos', 'Carpeta en Drive', P.drive],
].filter(Boolean).map(([et, txt, url]) => h('li', {}, h('a', { href: url, target: url.startsWith('http') ? '_blank' : null, rel: 'noopener' }, h('span', {}, et), txt))));

// Proyectos con filtro por categoría ---------------------------------------
const categorias = [...new Set(datos.proyectos.map((p) => p.categoria))];
let catActiva = 'Todos';
function pintarProyectos() {
  const lista = datos.proyectos.filter((p) => catActiva === 'Todos' || p.categoria === catActiva);
  $('#tarjetas').replaceChildren(...lista.map((p) => h('article', { class: 'tarjeta' },
    h('div', { class: 'meta' }, `${p.categoria} · ${p.anio}`), h('h3', {}, p.titulo), h('p', {}, p.resumen),
    h('div', { class: 'acciones' },
      (p.modelo || p.sketchfab) ? h('button', { class: 'btn', type: 'button', onclick: () => { mostrarModelo(p); location.hash = 'modelos'; } }, 'Ver en 3D') : null,
      (idYoutube(p.video.youtube) || p.video.local) ? h('button', { class: 'btn', type: 'button', onclick: () => abrirDialogo(videoNodo(p.titulo, p.video)) }, 'Ver video') : null,
      p.pdf ? h('button', { class: 'btn', type: 'button', onclick: () => abrirDialogo(h('iframe', { src: p.pdf, title: p.titulo })) }, 'Ver PDF') : null),
    h('div', { class: 'etiquetas' }, p.herramientas.map((t) => h('span', {}, t))))));
}
const chip = (txt, activa, fn) => h('button', { type: 'button', 'aria-pressed': String(activa), onclick: fn }, txt);
function pintarFiltros() {
  $('#filtros').replaceChildren(...['Todos', ...categorias].map((c) => chip(c, c === catActiva, () => { catActiva = c; pintarFiltros(); pintarProyectos(); })));
}
pintarFiltros(); pintarProyectos();

// ---------------------------------------------------------------------------
// Visores: modelo 3D (<model-viewer>), video (YouTube sin cookies o mp4) y documentos (PDF/imagen)
// ---------------------------------------------------------------------------
let modeloCargado = null;
async function mostrarModelo(p) {
  const visor = $('#visor');
  const marcar = () => $$('#lista-modelos button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === p.id)));
  if (p.sketchfab && !p.modelo) { // modelo alojado en Sketchfab: se incrusta (no pesa nada en el sitio)
    const uid = encodeURIComponent(p.sketchfab);
    visor.replaceChildren(h('iframe', { title: `Modelo 3D: ${p.titulo}`, src: `https://sketchfab.com/models/${uid}/embed?autospin=0.2&ui_infos=0&ui_watermark=0&dnt=1`, allow: 'autoplay; fullscreen; xr-spatial-tracking', allowfullscreen: true, style: 'width:100%;height:100%;border:0' }));
    marcar(); return;
  }
  if (!modeloCargado) modeloCargado = import('../vendor/model-viewer.min.js'); // solo se descarga si alguien lo abre
  await modeloCargado;
  const mv = h('model-viewer', { src: p.modelo, alt: `Modelo 3D: ${p.titulo}`, 'camera-controls': true, 'auto-rotate': true, 'shadow-intensity': '1', exposure: '1', loading: 'eager', 'interaction-prompt': 'auto' });
  visor.replaceChildren(mv);
  $$('#lista-modelos button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === p.id)));
}
const conModelo = datos.proyectos.filter((p) => p.modelo || p.sketchfab);
$('#lista-modelos').append(...datos.proyectos.filter((p) => ['Diseño 3D', 'Electrónica e IoT'].includes(p.categoria)).map((p) => h('li', {},
  h('button', { type: 'button', 'data-id': p.id, 'aria-pressed': 'false', disabled: (p.modelo || p.sketchfab) ? null : true, onclick: () => mostrarModelo(p) },
    h('span', {}, p.titulo), h('small', {}, (p.modelo || p.sketchfab) ? 'Girar' : 'Próximamente')))));
if (conModelo.length) mostrarModelo(conModelo[0]);
else $('#visor').append(h('p', { class: 'vacio' }, 'Los modelos 3D interactivos se están preparando: pronto podrás girarlos y acercarte a cada detalle.'));

function videoNodo(titulo, v) {
  const marco = h('div', { class: 'marco' });
  if (v.local) { marco.append(h('video', { src: v.local, controls: true, playsinline: true, preload: 'metadata', title: titulo })); return marco; }
  const id = idYoutube(v.youtube);
  if (id) {
    marco.style.backgroundImage = `url(https://i.ytimg.com/vi/${id}/hqdefault.jpg)`;
    marco.append(h('button', { class: 'play', type: 'button', 'aria-label': `Reproducir: ${titulo}`, onclick: () => {
      marco.replaceChildren(h('iframe', { src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`, title: titulo, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: true }));
    } }, '▶'));
    return marco;
  }
  marco.append(h('p', { class: 'pendiente' }, 'Video próximamente.'));
  return marco;
}
$('#videos-rejilla').append(...datos.videos.map((v) => h('article', { class: 'video' }, videoNodo(v.titulo, v), h('div', { class: 'pie-video' }, h('h3', {}, v.titulo), h('small', {}, v.detalle)))));

const dlg = $('#dlg');
function abrirDialogo(nodo) { $('#dlg-cuerpo').replaceChildren(nodo); dlg.showModal(); }
dlg.addEventListener('close', () => $('#dlg-cuerpo').replaceChildren());
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

// Certificados -----------------------------------------------------------------
const entidades = ['Todos', ...new Set(datos.certificados.map((c) => c.entidad.split(' · ')[0]))];
let entActiva = 'Todos';
function pintarCerts() {
  const lista = datos.certificados.filter((c) => entActiva === 'Todos' || c.entidad.startsWith(entActiva));
  $('#certs').replaceChildren(...lista.map((c) => h('li', {},
    h('div', {}, h('b', {}, c.nombre), h('small', {}, `${c.entidad} · ${c.fecha}`)),
    h('div', { class: 'acciones' }, c.verificar ? h('a', { class: 'btn', href: c.verificar, target: '_blank', rel: 'noopener' }, 'Verificar') : null,
    c.archivo
      ? h('button', { class: 'btn', type: 'button', onclick: () => abrirDialogo(/\.pdf($|\?)/i.test(c.archivo) ? h('iframe', { src: c.archivo, title: c.nombre }) : h('img', { src: c.archivo, alt: c.nombre })) }, 'Ver')
      : h('small', {}, 'Próximamente')))));
}
function pintarFiltrosCert() {
  $('#cert-filtros').replaceChildren(...entidades.map((e) => chip(e, e === entActiva, () => { entActiva = e; pintarFiltrosCert(); pintarCerts(); })));
}
pintarFiltrosCert(); pintarCerts();

// ---------------------------------------------------------------------------
// Nube de partículas
// ---------------------------------------------------------------------------
const reducidoSO = matchMedia('(prefers-reduced-motion: reduce)').matches;
const guardado = localStorage.getItem('reducir-movimiento');
let reducir = guardado != null ? guardado === '1' : reducidoSO;
const btnMov = $('#btn-mov');
const pintarBoton = () => { btnMov.setAttribute('aria-pressed', String(reducir)); btnMov.textContent = reducir ? 'Activar movimiento' : 'Reducir movimiento'; };

// forma por escenario. Cada una recibe (N, aspecto, alto_px, tamaño_punto).
const filasTiempo = datos.experiencia.slice().sort((a, b) => a.desde.localeCompare(b.desde)).map((e) => ({ desde: e.desde, hasta: e.hasta, etiqueta: e.corto || e.cargo }));
const grupos = categorias.map((c) => ({ nombre: c, valor: datos.proyectos.filter((p) => p.categoria === c).length }));
const FORMAS = {
  esfera: () => (N, a, px, punto) => F.esfera(N, a, px, { punto }),
  texto: () => (N, a, px, punto) => F.texto(N, a, px, { texto: P.corto, punto }),
  tiempo: () => (N, a, px, punto) => F.lineaTiempo(N, a, px, { filas: filasTiempo, punto }),
  constelacion: () => (N, a, px, punto) => F.constelacion(N, a, px, { grupos, punto }),
  nudo: () => (N, a, px, punto) => F.nudo3D(N, a, px, { punto }),
  reticula: () => (N, a, px, punto) => F.reticula(N, a, px, { punto }),
  enjambre: () => (N, a, px, punto) => F.enjambre(N, a, px, { punto }),
  hola: () => (N, a, px, punto) => F.texto(N, a, px, { texto: 'Hola', punto }),
};

const canvas = $('#nube');
let nube = null;
try { nube = crearParticulas(canvas); } catch (e) { console.warn('WebGL2 no disponible, se muestra solo el contenido.', e); }

if (!nube) canvas.hidden = true;
else {
  const escenarios = $$('.escenario');
  const leyenda = (el) => $('.fig', el);
  nube.alCambiar((forma, el) => {
    const f = leyenda(el); if (f) f.textContent = forma.leyenda;
    $$('.rotulo', el).forEach((n) => n.remove());   // rótulos que acompañan a la figura (años, categorías…)
    const a = el.clientWidth / el.clientHeight;
    forma.marcas.forEach((mk) => el.append(h('span', { class: `rotulo${mk.izq ? ' izq' : ''}`, 'aria-hidden': 'true', style: `left:${((mk.x / a + 0.5) * 100).toFixed(2)}%;top:${((0.5 - mk.y) * 100).toFixed(2)}%` }, mk.texto)));
  });

  // Escenario activo = el que está más cerca del centro de la pantalla y se ve.
  let activo = null, pendiente = 0;
  function elegir() {
    pendiente = 0;
    let mejor = null, dmin = Infinity;
    for (const el of escenarios) {
      const r = el.getBoundingClientRect();
      if (r.bottom < innerHeight * 0.1 || r.top > innerHeight * 0.9) continue;
      const d = Math.abs(r.top + r.height / 2 - innerHeight / 2);
      if (d < dmin) { dmin = d; mejor = el; }
    }
    if (!mejor || mejor === activo) return;
    activo = mejor;
    nube.irA(mejor, FORMAS[mejor.dataset.forma]());
  }
  const pedir = () => { if (!pendiente) pendiente = requestAnimationFrame(elegir); };
  addEventListener('scroll', pedir, { passive: true });
  addEventListener('resize', pedir);

  // Temperatura: desordena la retícula.
  const rango = $('#temperatura'), salida = $('#temp-valor');
  const aplicarTemp = () => {
    const t = Number(rango.value) / 100;
    nube.setTemperatura(t);
    salida.textContent = `T = ${fmtT(t)} · ${t < 0.34 ? 'fría' : t < 0.67 ? 'templada' : 'caliente'}`;
  };
  rango.addEventListener('input', aplicarTemp); aplicarTemp();

  btnMov.addEventListener('click', () => { reducir = !reducir; localStorage.setItem('reducir-movimiento', reducir ? '1' : '0'); pintarBoton(); nube.setReducido(reducir); });
  pintarBoton(); nube.setReducido(reducir);
  elegir(); nube.arrancar();
  window.__nube = nube; // para depurar en consola: __nube.N, __nube.forma
}
pintarBoton();
