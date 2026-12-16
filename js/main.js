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
  pala: 'M15.5 2.5l6 6-2.5 1L14.5 5z M16.7 7.3L11 13 M8 10l6 6-3.5 3.5c-2.5 2.5-8 2-8 2s-.5-5.5 2-8z',
  llave: 'M14.7 6.3a4.6 4.6 0 0 0-6 6L3.6 17.4a2.1 2.1 0 0 0 3 3l5.1-5.1a4.6 4.6 0 0 0 6-6l-3 3-2.7-.7-.7-2.7z',
  libro: 'M4 5.5c2.5-1.5 5.500-1.5 8 0 2.5-1.5 5.5-1.5 8 0V19c-2.5-1.5-5.5-1.5-8 0-2.5-1.5-5.5-1.5-8 0z M12 5.5V19',
  pantalla: 'M3 4.5h18v12H3z M8.5 20h7 M12 16.5V20',
  birrete: 'M2 9l10-4.5L22 9l-10 4.5z M6 11v5c3 2.5 9 2.5 12 0v-5 M22 9v5.5',
  ojo: 'M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.500-10 6.500S2 12 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  play: 'M8 5.5v13l11-6.5z',
  sobre: 'M3 6h18v12H3z M3 7l9 6.5L21 7',
  linkedin: 'M4 4h16v16H4z M8 10.5V16 M8 7.6v.1 M12 16v-5.500 M12 13c0-3.500 5-3.500 5 0v3',
  codigo: 'M8 7l-5 5 5 5 M16 7l5 5-5 5 M13.5 5l-3 14',
};
function icono(nombre, clase = 'ico') {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', clase); s.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', ICONOS[nombre] || ''); s.append(p); return s;
}

const json = (u) => fetch(u).then((r) => r.json());
const imagenes = new Map(); // src -> promesa de <img> ya cargada
const cargarImagen = (src) => {
  if (!imagenes.has(src)) imagenes.set(src, new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }));
  return imagenes.get(src);
};
const [datos, modeloBarras] = await Promise.all([json('data/perfil.json'), json('data/barras.json')]);
const P = datos.persona;

// Acepta el ID ("aqz-KE-bpKQ") o cualquier enlace de YouTube (watch?v=, youtu.be/, /embed/, /shorts/).
function idYoutube(v) {
  const s = String(v || '').trim();
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{11})/);
  return m ? m[1] : (/^[\w-]{11}$/.test(s) ? s : '');
}

let nube = null, activo = null; // la nube se crea más abajo
const reducidoSO = matchMedia('(prefers-reduced-motion: reduce)').matches;
const guardado = localStorage.getItem('reducir-movimiento');
let reducir = guardado != null ? guardado === '1' : reducidoSO;
const escenario = (forma) => $(`.escenario[data-forma="${forma}"]`);
const refrescar = (forma) => { if (nube && activo === escenario(forma)) mostrarFigura(activo); };

// ---------------------------------------------------------------------------
// Diálogo: galería de imágenes, PDF, video y modelo 3D
// ---------------------------------------------------------------------------
const dlg = $('#dlg');
let teclas = null;
function abrirDialogo(...nodos) { $('#dlg-cuerpo').replaceChildren(...nodos); if (!dlg.open) dlg.showModal(); }
dlg.addEventListener('close', () => { $('#dlg-cuerpo').replaceChildren(); teclas = null; });
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
dlg.addEventListener('keydown', (e) => teclas?.(e.key));

function galeria(titulo, lista, i = 0) {
  const ir = (n) => galeria(titulo, lista, (n + lista.length) % lista.length);
  abrirDialogo(h('img', { src: lista[i], alt: `${titulo} (${i + 1} de ${lista.length})` }),
    lista.length > 1 ? h('button', { class: 'paso izq', type: 'button', 'aria-label': 'Anterior', onclick: () => ir(i - 1) }, '‹') : '',
    lista.length > 1 ? h('button', { class: 'paso der', type: 'button', 'aria-label': 'Siguiente', onclick: () => ir(i + 1) }, '›') : '',
    h('p', { class: 'pie-dlg' }, `${titulo} · ${i + 1} / ${lista.length}`));
  teclas = (k) => { if (k === 'ArrowRight') ir(i + 1); if (k === 'ArrowLeft') ir(i - 1); };
}
const verPdf = (src, titulo) => abrirDialogo(h('iframe', { src, title: titulo }), h('a', { class: 'btn pie-dlg', href: src, target: '_blank', rel: 'noopener' }, 'Abrir en otra pestaña'));
let modeloCargado = null;
async function verModelo(p) {
  if (p.sketchfab) {
    abrirDialogo(h('iframe', { title: `Modelo 3D: ${p.titulo}`, src: `https://sketchfab.com/models/${encodeURIComponent(p.sketchfab)}/embed?autostart=1&autospin=0.2&ui_infos=0&ui_watermark=0&dnt=1`, allow: 'autoplay; fullscreen; xr-spatial-tracking', allowfullscreen: true }));
    return;
  }
  await (modeloCargado ||= import('../vendor/model-viewer.min.js')); // solo se descarga si alguien lo abre
  abrirDialogo(h('model-viewer', { src: p.modelo, alt: `Modelo 3D: ${p.titulo}`, 'camera-controls': true, 'auto-rotate': true, 'shadow-intensity': '1' }));
}
const tiene3d = (p) => Boolean(p.modelo || p.sketchfab);
const tieneVideo = (p) => Boolean(p.video?.local || idYoutube(p.video?.youtube));
function videoNodo(titulo, v, auto = false) {
  const id = idYoutube(v.youtube);
  return v.local
    ? h('video', { src: v.local, controls: true, playsinline: true, autoplay: auto, preload: 'metadata', title: titulo, poster: v.poster })
    : h('iframe', { src: `https://www.youtube-nocookie.com/embed/${id}?rel=0${auto ? '&autoplay=1' : ''}`, title: titulo, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: true });
}

// ---------------------------------------------------------------------------
// Contenido
// ---------------------------------------------------------------------------
const enCurso = datos.estudios_en_curso || [];
$('#h-titular').textContent = P.titular;
$('#anio').textContent = new Date().getFullYear();
$('#perfil-texto').append(...P.resumen.map((t) => h('p', {}, t)));
$('#perfil-datos').append(...[P.ubicacion, ...datos.idiomas.map((i) => `${i.idioma}: ${i.nivel}`), datos.formacion[0].titulo.split(' con ')[0]].map((t) => h('li', {}, t)));

const itemExp = (e, extra) => h('li', { class: extra ? 'en-curso' : null },
  h('div', { class: 'cuando' }, e.periodo),
  h('div', {}, h('h3', {}, icono(e.icono), e.cargo || e.titulo), h('p', { class: 'org' }, e.lugar ? `${e.org} · ${e.lugar}` : e.org),
    extra, e.logros?.length ? h('ul', {}, e.logros.map((l) => h('li', {}, l))) : null));
$('#exp-lista').append(
  ...enCurso.map((e) => itemExp(e, h('p', { class: 'avance' }, h('span', { class: 'construyendo', 'aria-hidden': 'true' }), 'En construcción'))),
  ...datos.experiencia.map((e) => itemExp(e)));

$('#competencias').append(...datos.competencias.map((c) => h('div', {}, h('h3', {}, c.grupo), h('p', {}, c.items.join(' · ')))));

const chip = (txt, activa, fn) => h('button', { type: 'button', 'aria-pressed': String(activa), onclick: fn }, txt);

// Proyectos: el filtro también cambia la figura de partículas ----------------
const categorias = [...new Set(datos.proyectos.map((p) => p.categoria))];
let catActiva = 'Todos';
function tarjeta(p) {
  const fotos = p.imagenes || [];
  return h('article', { class: 'tarjeta' },
    fotos.length ? h('button', { class: 'foto', type: 'button', 'aria-label': `Ver imágenes de ${p.titulo}`, onclick: () => galeria(p.titulo, fotos) },
      h('img', { src: fotos[0], alt: '', loading: 'lazy' }), fotos.length > 1 ? h('span', {}, `${fotos.length} imágenes`) : null) : null,
    h('div', { class: 'meta' }, `${p.categoria} · ${p.anio}`), h('h3', {}, p.titulo), h('p', {}, p.resumen),
    h('div', { class: 'acciones' },
      p.pdf ? h('button', { class: 'btn', type: 'button', onclick: () => verPdf(p.pdf, p.titulo) }, 'Ver PDF') : null,
      tieneVideo(p) ? h('button', { class: 'btn', type: 'button', onclick: () => abrirDialogo(videoNodo(p.titulo, p.video, true)) }, 'Ver video') : null,
      tiene3d(p) ? h('button', { class: 'btn', type: 'button', onclick: () => verModelo(p) }, 'Modelo 3D') : null),
    h('div', { class: 'etiquetas' }, p.herramientas.map((t) => h('span', {}, t))));
}
function pintarProyectos() { $('#tarjetas').replaceChildren(...datos.proyectos.filter((p) => catActiva === 'Todos' || p.categoria === catActiva).map(tarjeta)); }
function pintarFiltros() {
  $('#filtros').replaceChildren(...['Todos', ...categorias].map((c) => chip(c, c === catActiva, () => { catActiva = c; pintarFiltros(); pintarProyectos(); refrescar('proyectos'); })));
}
pintarFiltros(); pintarProyectos();

// Modelos en 3D: a la izquierda los planos reales (Sketchfab), a la derecha las barras en partículas.
const conPlanos = datos.proyectos.find((p) => p.sketchfab);
if (conPlanos) {
  $('#visor').append(h('iframe', { title: `Planos en 3D: ${conPlanos.titulo}`, loading: 'lazy', src: `https://sketchfab.com/models/${encodeURIComponent(conPlanos.sketchfab)}/embed?autostart=0&autospin=0.15&ui_infos=0&ui_watermark=0&dnt=1`, allow: 'autoplay; fullscreen; xr-spatial-tracking', allowfullscreen: true }));
  $('#visor-pie').append(`${conPlanos.titulo} · `, h('a', { href: conPlanos.planos || `https://sketchfab.com/models/${conPlanos.sketchfab}`, target: '_blank', rel: 'noopener' }, 'Abrir los planos en Sketchfab ↗'));
}
$('#lista-modelos').append(...datos.proyectos.filter((p) => p.categoria === 'Diseño 3D').map((p) => h('li', {},
  h('div', {}, h('b', {}, p.titulo), h('small', {}, p.anio)),
  h('div', { class: 'acciones' },
    tiene3d(p) ? h('button', { class: 'btn', type: 'button', onclick: () => verModelo(p) }, 'Modelo 3D') : null,
    p.imagenes?.length ? h('button', { class: 'btn', type: 'button', onclick: () => galeria(p.titulo, p.imagenes) }, 'Imágenes') : null,
    tieneVideo(p) ? h('button', { class: 'btn', type: 'button', onclick: () => abrirDialogo(videoNodo(p.titulo, p.video, true)) }, 'Video') : null))));

// ---------------------------------------------------------------------------
// Vitrinas (certificados y videos): la imagen se forma en partículas y luego se ve nítida
// ---------------------------------------------------------------------------
const vitrina = { certificado: { item: null, turno: 0 }, video: { item: null, turno: 0 } };
const imagenDe = (tipo) => { const it = vitrina[tipo].item; return tipo === 'certificado' ? it?.vista : it?.poster; };

// La versión nítida ocupa exactamente el mismo rectángulo que la figura de partículas (ver figuras.js).
function colocarNitida(el, img) {
  const a = el.clientWidth / el.clientHeight, ia = img.width / img.height, alto = Math.min(0.86, (0.92 * a) / ia);
  const n = $('.nitida', el);
  n.style.height = `${alto * 100}%`; n.style.width = `${((alto * ia) / a) * 100}%`;
}
async function prepararNitida(el) {
  const tipo = el.dataset.forma, v = vitrina[tipo], turno = ++v.turno, n = $('.nitida', el), src = imagenDe(tipo);
  n.classList.remove('lista'); $('video, iframe', el)?.remove();
  if (!src) { n.removeAttribute('src'); return; }
  const img = await cargarImagen(src);
  if (!img || turno !== v.turno) return;
  n.src = src; colocarNitida(el, img);
  setTimeout(() => { if (turno === v.turno) n.classList.add('lista'); }, nube && !reducir ? 2300 : 0);
}
function seleccionar(tipo, item) {
  vitrina[tipo].item = item;
  const el = escenario(tipo);
  if (tipo === 'certificado') { pintarCerts(); $('#cert-nombre').textContent = item.nombre; $('.ojo', el).hidden = !item.archivo; $('.ojo', el).setAttribute('aria-label', `Ver el certificado: ${item.nombre}`); }
  else { pintarVideos(); $('#video-nombre').textContent = `${item.titulo} · ${item.detalle}`; $('.ojo', el).hidden = false; $('.ojo', el).setAttribute('aria-label', `Reproducir: ${item.titulo}`); }
  if (!nube) { prepararNitida(el); return; }
  const r = el.getBoundingClientRect();
  if (r.top < 60 || r.bottom > innerHeight) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  activo = el; mostrarFigura(el);
}

// Certificados
const entidades = ['Todos', ...new Set(datos.certificados.map((c) => c.entidad.split(' · ')[0]))];
let entActiva = 'Todos';
const abrirCert = (c) => { if (!c.archivo) return; if (/\.pdf($|\?)/i.test(c.archivo)) verPdf(c.archivo, c.nombre); else abrirDialogo(h('img', { src: c.archivo, alt: c.nombre })); };
function pintarCerts() {
  const lista = datos.certificados.filter((c) => entActiva === 'Todos' || c.entidad.startsWith(entActiva));
  const caja = $('#certs'), pos = caja.scrollTop;
  caja.replaceChildren(...lista.map((c) => h('li', { class: c === vitrina.certificado.item ? 'elegido' : null },
    h('button', { class: 'cert-elegir', type: 'button', 'aria-pressed': String(c === vitrina.certificado.item), onclick: () => seleccionar('certificado', c) },
      h('b', {}, c.nombre), h('small', {}, `${c.entidad} · ${c.fecha}${c.archivo ? '' : ' · próximamente'}`)),
    h('div', { class: 'acciones' }, c.verificar ? h('a', { class: 'btn', href: c.verificar, target: '_blank', rel: 'noopener' }, 'Verificar') : null,
      c.archivo ? h('button', { class: 'btn', type: 'button', onclick: () => abrirCert(c) }, 'Ver') : null))));
  caja.scrollTop = pos;
}
function pintarFiltrosCert() { $('#cert-filtros').replaceChildren(...entidades.map((e) => chip(e, e === entActiva, () => { entActiva = e; pintarFiltrosCert(); pintarCerts(); }))); }

// Videos
const GRUPOS = { Todos: 'Todos', '3D': 'Animación 3D', Video: 'Video y edición' };
let grupoActivo = 'Todos';
function pintarVideos() {
  const caja = $('#videos-lista'), pos = caja.scrollTop;
  caja.replaceChildren(...datos.videos.filter((v) => grupoActivo === 'Todos' || v.grupo === grupoActivo).map((v) => h('li', {},
    h('button', { type: 'button', 'aria-pressed': String(v === vitrina.video.item), onclick: () => seleccionar('video', v) },
      h('img', { src: v.poster, alt: '', loading: 'lazy' }), h('span', {}, h('b', {}, v.titulo), h('small', {}, v.detalle))))));
  caja.scrollTop = pos;
}
function pintarFiltrosVideo() { $('#video-filtros').replaceChildren(...Object.entries(GRUPOS).map(([k, t]) => chip(t, k === grupoActivo, () => { grupoActivo = k; pintarFiltrosVideo(); pintarVideos(); }))); }
function reproducir() {
  const v = vitrina.video.item, el = escenario('video');
  if (!v) return;
  vitrina.video.turno++; $('.nitida', el).classList.remove('lista'); $('.ojo', el).hidden = true;
  el.append(videoNodo(v.titulo, v, true));
  if (nube) nube.irA(el, (N, a) => new F.Molde(N, a, 1).cerrar()); // las partículas se apagan mientras se ve el video
}

vitrina.certificado.item = datos.certificados.find((c) => c.vista) || datos.certificados[0];
vitrina.video.item = datos.videos[0];
$('#cert-nombre').textContent = vitrina.certificado.item.nombre;
$('#video-nombre').textContent = `${vitrina.video.item.titulo} · ${vitrina.video.item.detalle}`;
$('[data-forma="certificado"] .ojo').append(icono('ojo', 'ico-ojo'), h('span', {}, 'Ver'));
$('[data-forma="video"] .ojo').append(icono('play', 'ico-ojo'), h('span', {}, 'Reproducir'));
$('[data-forma="certificado"] .ojo').addEventListener('click', () => abrirCert(vitrina.certificado.item));
$('[data-forma="video"] .ojo').addEventListener('click', reproducir);
pintarFiltrosCert(); pintarCerts(); pintarFiltrosVideo(); pintarVideos();

// ---------------------------------------------------------------------------
// Contacto: cada tarjeta forma su ícono; al pulsarla, las partículas la "cargan"
// ---------------------------------------------------------------------------
const contactos = [
  { et: 'Correo', txt: P.correo, ico: 'sobre', copiar: P.correo, url: `mailto:${P.correo}` },
  { et: 'LinkedIn', txt: 'juanpablomosquerapascuas', ico: 'linkedin', url: P.linkedin },
  P.github ? { et: 'GitHub', txt: P.github.replace('https://github.com/', ''), ico: 'codigo', url: P.github } : null,
].filter(Boolean);
let figuraContacto = 'Hola', turnoCarga = 0;
const enContacto = () => activo === escenario('contacto') || activo?.classList.contains('tarjeta-contacto');
function verIcono(c) { if (!nube) return; figuraContacto = c ? c.ico : 'Hola'; activo = escenario('contacto'); mostrarFigura(activo); }
async function cargarContacto(e, c, li) {
  const estado = $('.estado-c', li), turno = ++turnoCarga;
  if (c.copiar) {
    e.preventDefault();
    try { await navigator.clipboard.writeText(c.copiar); estado.dataset.fin = 'Copiado ✓'; } catch { estado.dataset.fin = 'Selecciona y copia'; }
  } else estado.dataset.fin = 'Abierto ✓';
  $$('.tarjeta-contacto').forEach((x) => x.classList.remove('cargando', 'listo'));
  void li.offsetWidth; li.classList.add('cargando'); estado.textContent = 'Cargando…';
  if (nube && !reducir) { activo = li; nube.setParametros({ duracion: 1.2, empuje: 0.2 }); nube.irA(li, (N, a, px, punto) => G.carga(N, a, px, { punto })); }
  setTimeout(() => {
    if (turno !== turnoCarga) return;
    li.classList.replace('cargando', 'listo'); estado.textContent = estado.dataset.fin;
    if (nube && !reducir && enContacto()) { figuraContacto = '¡Gracias!'; activo = escenario('contacto'); mostrarFigura(activo); }
  }, reducir ? 0 : 1500);
}
$('#contacto-lista').append(...contactos.map((c) => {
  const li = h('li', { class: 'tarjeta-contacto' });
  li.append(h('a', { href: c.url, target: c.url.startsWith('http') ? '_blank' : null, rel: 'noopener', onclick: (e) => cargarContacto(e, c, li), onpointerenter: () => verIcono(c), onfocus: () => verIcono(c) },
    icono(c.ico), h('span', { class: 'et' }, c.et), h('span', { class: 'dato' }, c.txt), h('span', { class: 'estado-c', 'aria-live': 'polite' }, c.copiar ? 'Pulsa para copiar' : 'Pulsa para abrir')));
  return li;
}));

// ---------------------------------------------------------------------------
// Nube de partículas: cada sección tiene una figura que habla de ella
// ---------------------------------------------------------------------------
const btnMov = $('#btn-mov');
const pintarBoton = () => { btnMov.setAttribute('aria-pressed', String(reducir)); btnMov.textContent = reducir ? 'Activar movimiento' : 'Reducir movimiento'; };

const firmaImg = await cargarImagen('assets/img/firma.png');
const filasTiempo = datos.experiencia.slice().sort((a, b) => a.desde.localeCompare(b.desde)).map((e) => ({ desde: e.desde, hasta: e.hasta, etiqueta: e.corto || e.cargo, icono: e.icono }));
const filasCurso = enCurso.map((e) => ({ desde: e.desde, etiqueta: e.corto || e.titulo, icono: e.icono }));
let indiceSolido = 4;

const porCategoria = { 'Diseño 3D': G.texto3D, 'Electrónica e IoT': G.placa, 'Datos y estadística': G.hojaBinaria, 'IA y automatización': G.bot };
const enVitrina = (tipo) => {
  const img = vitrina[tipo].img;
  return img ? (N, a, px) => G.certificado(N, a, px, { img }) : (N, a, px, punto) => F.texto(N, a, px, { texto: 'Próximamente', punto });
};
// Cada escenario (data-forma) devuelve la función que el motor llamará con (N, aspecto, alto_px, tamaño_punto).
const FORMAS = {
  solido: () => (N, a, px, punto) => G.solido(N, a, px, { punto, indice: indiceSolido }),
  firma: () => (N, a, px, punto) => (firmaImg ? G.firma(N, a, px, { img: firmaImg, punto }) : F.texto(N, a, px, { texto: 'Juan Pablo\nMosquera', punto })),
  tiempo: () => (N, a, px, punto) => F.lineaTiempo(N, a, px, { filas: filasTiempo, enCurso: filasCurso, punto }),
  proyectos: () => { const figura = porCategoria[catActiva] || G.cuatroAreas; return (N, a, px, punto) => figura(N, a, px, { punto }); },
  barras: () => (N, a, px, punto) => G.barras(N, a, px, { modelo: modeloBarras, punto }),
  certificado: () => enVitrina('certificado'),
  video: () => enVitrina('video'),
  contacto: () => {
    const f = figuraContacto;
    return (N, a, px, punto) => (ICONOS[f] ? G.icono(N, a, px, { d: ICONOS[f], punto }) : F.texto(N, a, px, { texto: f, punto }));
  },
};

async function mostrarFigura(el) {
  const forma = el.dataset.forma, v = vitrina[forma];
  if (v) {
    prepararNitida(el); $('.ojo', el).hidden = forma === 'certificado' && !v.item.archivo;
    const src = imagenDe(forma), img = src ? await cargarImagen(src) : null;
    if (src !== imagenDe(forma) || activo !== el) return; // mientras cargaba se eligió otra cosa
    v.img = img;
  }
  nube.setParametros({ empuje: v ? 0.1 : 1, duracion: forma === 'contacto' ? 1.5 : 2.4 });
  nube.irA(el, FORMAS[forma]());
}

const canvas = $('#nube');
try { nube = crearParticulas(canvas); } catch (e) { console.warn('WebGL2 no disponible, se muestra solo el contenido.', e); }

if (!nube) { canvas.hidden = true; $$('.escenario .nitida').forEach((n) => prepararNitida(n.parentElement)); }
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
    if (!mejor || mejor === activo || (mejor === escenario('contacto') && enContacto())) return;
    activo = mejor;
    mostrarFigura(mejor);
  }
  const pedir = () => { if (!pendiente) pendiente = requestAnimationFrame(elegir); };
  addEventListener('scroll', pedir, { passive: true });
  addEventListener('resize', () => { pedir(); $$('.escenario .nitida[src]').forEach(async (n) => { const img = await cargarImagen(n.getAttribute('src')); if (img) colocarNitida(n.parentElement, img); }); });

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
