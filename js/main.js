// Arranque: carga los datos, pinta las secciones y conecta la nube de partículas a cada escenario.
import { crearParticulas } from './particulas.js';
import * as F from './formas.js';
import * as G from './figuras.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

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

// Iconos propios, de trazo, en una rejilla de 24x24.
const ICONOS = {
  pala: 'M15.500 2.500l6 6-2.500 1-4.500-4.500z M16.700 7.300L11 13 M8 10l6 6-3.500 3.500c-2.500 2.500-8 2-8 2s-.500-5.500 2-8z',
  llave: 'M14.7 6.3a4.6 4.6 0 0 0-6 6L3.6 17.4a2.1 2.1 0 0 0 3 3l5.1-5.1a4.6 4.6 0 0 0 6-6l-3 3-2.7-.7-.7-2.7z',
  libro: 'M4 5.5c2.500-1.500 5.500-1.500 8 0 2.500-1.500 5.500-1.500 8 0V19c-2.500-1.500-5.500-1.500-8 0-2.500-1.500-5.500-1.500-8 0z M12 5.5V19',
  pantalla: 'M3 4.500h18v12H3z M8.500 20h7 M12 16.500V20',
  birrete: 'M2 9l10-4.500L22 9l-10 4.500z M6 11v5c3 2.500 9 2.500 12 0v-5 M22 9v5.500',
  ojo: 'M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
};
function icono(nombre, clase = 'ico') {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', clase); s.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', ICONOS[nombre] || ''); s.append(p); return s;
}

const json = (u) => fetch(u).then((r) => r.json());
const cargarImagen = (src) => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = src; });
const [datos, modeloBarras] = await Promise.all([json('data/perfil.json'), json('data/barras.json')]);
const P = datos.persona;

// Con ?demo=1 se suman los ejemplos (modelo 3D, PDF, video) para ver la página "llena". Sin eso, solo tus datos.
if (new URLSearchParams(location.search).has('demo')) {
  const ej = await json('data/ejemplos.json');
  datos.proyectos.push(...ej.proyectos); datos.certificados.unshift(...ej.certificados); datos.videos.unshift(...ej.videos);
}

// Acepta el ID ("aqz-KE-bpKQ") o cualquier enlace de YouTube (watch?v=, youtu.be/, /embed/, /shorts/).
function idYoutube(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{11})/);
  return m ? m[1] : (/^[\w-]{11}$/.test(s) ? s : '');
}

// Estado de la nube (se llena más abajo). Los controles de contenido la avisan a través de estas funciones.
let nube = null, activo = null;
const escenario = (forma) => $(`.escenario[data-forma="${forma}"]`);
const refrescar = (forma) => { if (nube && activo === escenario(forma)) mostrarFigura(activo); };

// ---------------------------------------------------------------------------
// Contenido
// ---------------------------------------------------------------------------
const enCurso = datos.estudios_en_curso || [];
$('#h-titular').textContent = P.titular;
$('#anio').textContent = new Date().getFullYear();
$('#perfil-texto').append(...P.resumen.map((t) => h('p', {}, t)));
$('#perfil-datos').append(...[P.ubicacion, ...datos.idiomas.map((i) => `${i.idioma}: ${i.nivel}`), datos.formacion[0].titulo.split(' con ')[0], ...enCurso.map((e) => `${e.titulo} (${e.org}, en curso)`)].map((t) => h('li', {}, t)));

const itemExp = (e, extra) => h('li', { class: extra ? 'en-curso' : null },
  h('div', { class: 'cuando' }, e.periodo),
  h('div', {}, h('h3', {}, icono(e.icono), e.cargo || e.titulo), h('p', { class: 'org' }, e.lugar ? `${e.org} · ${e.lugar}` : e.org),
    extra, e.logros?.length ? h('ul', {}, e.logros.map((l) => h('li', {}, l))) : null));
$('#exp-lista').append(
  ...enCurso.map((e) => itemExp(e, h('p', { class: 'avance' }, h('span', { class: 'puntos', 'aria-hidden': 'true' }, Array.from({ length: 6 }, () => h('i'))), 'En curso'))),
  ...datos.experiencia.map((e) => itemExp(e)));

$('#competencias').append(...datos.competencias.map((c) => h('div', {}, h('h3', {}, c.grupo), h('p', {}, c.items.join(' · ')))));

$('#contacto-lista').append(...[
  ['Correo', P.correo, `mailto:${P.correo}`],
  P.telefono ? ['WhatsApp', P.telefono, `https://wa.me/${P.telefono.replace(/\D/g, '')}`] : null, // el teléfono no está en perfil.json a propósito
  ['LinkedIn', 'juanpablomosquerapascuas', P.linkedin],
  ['Documentos', 'Carpeta en Drive', P.drive],
].filter(Boolean).map(([et, txt, url]) => h('li', {}, h('a', { href: url, target: url.startsWith('http') ? '_blank' : null, rel: 'noopener' }, h('span', {}, et), txt))));

// Proyectos con filtro por categoría. El filtro también cambia la figura de partículas. ----------
const categorias = [...new Set(datos.proyectos.map((p) => p.categoria))];
let catActiva = 'Todos';
const tiene3d = (p) => Boolean(p.modelo || p.sketchfab);
function pintarProyectos() {
  const lista = datos.proyectos.filter((p) => catActiva === 'Todos' || p.categoria === catActiva);
  $('#tarjetas').replaceChildren(...lista.map((p) => h('article', { class: 'tarjeta' },
    h('div', { class: 'meta' }, `${p.categoria} · ${p.anio}`), h('h3', {}, p.titulo), h('p', {}, p.resumen),
    h('div', { class: 'acciones' },
      tiene3d(p) ? h('button', { class: 'btn', type: 'button', onclick: () => { mostrarModelo(p); location.hash = 'modelos'; } }, 'Ver en 3D') : null,
      (idYoutube(p.video.youtube) || p.video.local) ? h('button', { class: 'btn', type: 'button', onclick: () => abrirDialogo(videoNodo(p.titulo, p.video)) }, 'Ver video') : null,
      p.pdf ? h('button', { class: 'btn', type: 'button', onclick: () => abrirDialogo(h('iframe', { src: p.pdf, title: p.titulo })) }, 'Ver PDF') : null),
    h('div', { class: 'etiquetas' }, p.herramientas.map((t) => h('span', {}, t))))));
}
const chip = (txt, activa, fn) => h('button', { type: 'button', 'aria-pressed': String(activa), onclick: fn }, txt);
function pintarFiltros() {
  $('#filtros').replaceChildren(...['Todos', ...categorias].map((c) => chip(c, c === catActiva, () => { catActiva = c; pintarFiltros(); pintarProyectos(); refrescar('proyectos'); })));
}
pintarFiltros(); pintarProyectos();

// ---------------------------------------------------------------------------
// Visores: modelo 3D (<model-viewer> o Sketchfab), video (YouTube sin cookies o mp4) y documentos
// ---------------------------------------------------------------------------
let modeloCargado = null;
async function mostrarModelo(p, real = false) {
  const visor = $('#visor');
  $$('#lista-modelos button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === p.id)));
  if (p.sketchfab && (real || !p.modelo)) { // modelo real alojado en Sketchfab: se incrusta (no pesa nada en el sitio)
    const uid = encodeURIComponent(p.sketchfab);
    visor.replaceChildren(h('iframe', { title: `Modelo 3D: ${p.titulo}`, src: `https://sketchfab.com/models/${uid}/embed?autostart=1&autospin=0.2&ui_infos=0&ui_watermark=0&dnt=1`, allow: 'autoplay; fullscreen; xr-spatial-tracking', allowfullscreen: true }),
      p.modelo ? h('button', { class: 'btn sobre-visor', type: 'button', onclick: () => mostrarModelo(p) }, 'Volver al ilustrativo') : '');
    return;
  }
  if (!modeloCargado) modeloCargado = import('../vendor/model-viewer.min.js'); // solo se descarga si alguien lo abre
  await modeloCargado;
  visor.replaceChildren(
    h('model-viewer', { src: p.modelo, alt: `Modelo 3D: ${p.titulo}`, 'camera-controls': true, 'auto-rotate': true, 'camera-orbit': '35deg 70deg auto', 'shadow-intensity': '1', exposure: '1.1', loading: 'eager' }),
    p.ilustrativo ? h('span', { class: 'aviso-visor' }, 'Modelo ilustrativo') : '',
    p.sketchfab ? h('button', { class: 'btn sobre-visor', type: 'button', onclick: () => mostrarModelo(p, true) }, 'Ver el modelo real') : '');
}
const conModelo = datos.proyectos.filter(tiene3d);
$('#lista-modelos').append(...datos.proyectos.filter((p) => ['Diseño 3D', 'Electrónica e IoT'].includes(p.categoria)).map((p) => h('li', {},
  h('button', { type: 'button', 'data-id': p.id, 'aria-pressed': 'false', disabled: tiene3d(p) ? null : true, onclick: () => mostrarModelo(p) },
    h('span', {}, p.titulo), h('small', {}, tiene3d(p) ? 'Girar' : 'Próximamente')))));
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

// Certificados: elegir uno lo forma en partículas; el ojo (o "Ver") abre el documento. ----------
const entidades = ['Todos', ...new Set(datos.certificados.map((c) => c.entidad.split(' · ')[0]))];
let entActiva = 'Todos';
let certActual = datos.certificados.find((c) => c.vista) || datos.certificados[0];
const abrirCert = (c) => { if (c.archivo) abrirDialogo(/\.pdf($|\?)/i.test(c.archivo) ? h('iframe', { src: c.archivo, title: c.nombre }) : h('img', { src: c.archivo, alt: c.nombre })); };
function elegirCert(c) {
  certActual = c; pintarCerts(); actualizarOjo();
  if (!nube) return;
  const el = escenario('certificado'), r = el.getBoundingClientRect();
  if (r.bottom < 80 || r.top > innerHeight - 80) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); // en celular la figura queda arriba de la lista
  activo = el; mostrarFigura(el);
}
function actualizarOjo() {
  const b = $('#ojo'); b.hidden = !certActual.archivo;
  b.setAttribute('aria-label', `Ver el certificado: ${certActual.nombre}`);
  $('#cert-nombre').textContent = certActual.nombre;
}
function pintarCerts() {
  const lista = datos.certificados.filter((c) => entActiva === 'Todos' || c.entidad.startsWith(entActiva));
  const caja = $('#certs'), pos = caja.scrollTop;
  caja.replaceChildren(...lista.map((c) => h('li', { class: c === certActual ? 'elegido' : null },
    h('button', { class: 'cert-elegir', type: 'button', 'aria-pressed': String(c === certActual), onclick: () => elegirCert(c) },
      h('b', {}, c.nombre), h('small', {}, `${c.entidad} · ${c.fecha}${c.archivo ? '' : ' · próximamente'}`)),
    h('div', { class: 'acciones' }, c.verificar ? h('a', { class: 'btn', href: c.verificar, target: '_blank', rel: 'noopener' }, 'Verificar') : null,
      c.archivo ? h('button', { class: 'btn', type: 'button', onclick: () => abrirCert(c) }, 'Ver') : null))));
  caja.scrollTop = pos;
}
function pintarFiltrosCert() {
  $('#cert-filtros').replaceChildren(...entidades.map((e) => chip(e, e === entActiva, () => { entActiva = e; pintarFiltrosCert(); pintarCerts(); })));
}
$('#ojo').append(icono('ojo', 'ico-ojo'), h('span', {}, 'Ver'));
$('#ojo').addEventListener('click', () => abrirCert(certActual));
pintarFiltrosCert(); pintarCerts(); actualizarOjo();

// ---------------------------------------------------------------------------
// Nube de partículas: cada sección tiene una figura que habla de ella
// ---------------------------------------------------------------------------
const reducidoSO = matchMedia('(prefers-reduced-motion: reduce)').matches;
const guardado = localStorage.getItem('reducir-movimiento');
let reducir = guardado != null ? guardado === '1' : reducidoSO;
const btnMov = $('#btn-mov');
const pintarBoton = () => { btnMov.setAttribute('aria-pressed', String(reducir)); btnMov.textContent = reducir ? 'Activar movimiento' : 'Reducir movimiento'; };

const firmaImg = await cargarImagen('assets/img/firma.png').catch(() => null);
const filasTiempo = datos.experiencia.slice().sort((a, b) => a.desde.localeCompare(b.desde)).map((e) => ({ desde: e.desde, hasta: e.hasta, etiqueta: e.corto || e.cargo, icono: e.icono }));
const filasCurso = enCurso.map((e) => ({ desde: e.desde, etiqueta: e.corto || e.titulo, icono: e.icono }));
let indiceSolido = 4;
const vistas = new Map(); // imágenes de certificados ya cargadas

const porCategoria = { 'Diseño 3D': G.texto3D, 'Electrónica e IoT': G.placa, 'Datos y estadística': G.hojaBinaria, 'IA y automatización': G.bot };
// Cada escenario (data-forma) devuelve la función que el motor llamará con (N, aspecto, alto_px, tamaño_punto).
const FORMAS = {
  solido: () => (N, a, px, punto) => G.solido(N, a, px, { punto, indice: indiceSolido }),
  firma: () => (N, a, px, punto) => (firmaImg ? G.firma(N, a, px, { img: firmaImg, punto }) : F.texto(N, a, px, { texto: 'Juan Pablo\nMosquera', punto })),
  tiempo: () => (N, a, px, punto) => F.lineaTiempo(N, a, px, { filas: filasTiempo, enCurso: filasCurso, punto }),
  proyectos: () => { const figura = porCategoria[catActiva] || G.cuatroAreas; return (N, a, px, punto) => figura(N, a, px, { punto }); },
  barras: () => (N, a, px, punto) => G.barras(N, a, px, { modelo: modeloBarras, punto }),
  enjambre: () => (N, a, px, punto) => F.enjambre(N, a, px, { punto }),
  certificado: () => {
    const c = certActual, img = vistas.get(c.vista);
    if (img) return (N, a, px) => G.certificado(N, a, px, { img });
    return (N, a, px, punto) => F.texto(N, a, px, { texto: 'Próximamente', punto });
  },
  hola: () => (N, a, px, punto) => F.texto(N, a, px, { texto: 'Hola', punto }),
};

async function mostrarFigura(el) {
  const forma = el.dataset.forma;
  if (forma === 'certificado' && certActual.vista && !vistas.has(certActual.vista)) {
    const pedido = certActual;
    const img = await cargarImagen(pedido.vista).catch(() => null);
    if (img) vistas.set(pedido.vista, img);
    if (pedido !== certActual || activo !== el) return; // mientras cargaba se eligió otra cosa
  }
  nube.setParametros({ empuje: forma === 'certificado' ? 0.12 : 1 }); // que el cursor no le abra huecos al certificado
  nube.irA(el, FORMAS[forma]());
}

const canvas = $('#nube');
try { nube = crearParticulas(canvas); } catch (e) { console.warn('WebGL2 no disponible, se muestra solo el contenido.', e); }

if (!nube) canvas.hidden = true;
else {
  const escenarios = $$('.escenario');
  nube.alCambiar((forma, el) => {
    const f = $('.fig', el); if (f) f.textContent = forma.leyenda;
    $$('.rotulo', el).forEach((n) => n.remove());   // rótulos que acompañan a la figura (años, cargos…)
    const a = el.clientWidth / el.clientHeight;
    forma.marcas.forEach((mk) => el.append(h('span', { class: `rotulo${mk.izq ? ' izq' : ''}${mk.der ? ' der' : ''}`, 'aria-hidden': 'true', style: `left:${((mk.x / a + 0.5) * 100).toFixed(2)}%;top:${((0.5 - mk.y) * 100).toFixed(2)}%` },
      mk.icono ? icono(mk.icono) : null, mk.texto)));
  });

  // Escenario activo = el que está más cerca del centro de la pantalla y se ve.
  let pendiente = 0;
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
    mostrarFigura(mejor);
  }
  const pedir = () => { if (!pendiente) pendiente = requestAnimationFrame(elegir); };
  addEventListener('scroll', pedir, { passive: true });
  addEventListener('resize', pedir);

  // Portada: los sólidos perfectos se turnan cada 6 segundos.
  setInterval(() => {
    if (reducir || document.hidden || activo !== escenario('solido')) return;
    indiceSolido = (indiceSolido + 1) % G.SOLIDOS.length;
    mostrarFigura(activo);
  }, 6000);

  btnMov.addEventListener('click', () => { reducir = !reducir; localStorage.setItem('reducir-movimiento', reducir ? '1' : '0'); pintarBoton(); nube.setReducido(reducir); });
  pintarBoton(); nube.setReducido(reducir);
  elegir(); nube.arrancar();
  window.__nube = nube; // para depurar en consola: __nube.N, __nube.forma
}
pintarBoton();
