// Motor de partículas (WebGL2, sin dependencias).
//
// Idea: una sola nube de N puntos que SIEMPRE existe. Cada punto guarda dos
// posiciones, A (la forma de la que viene) y B (la forma a la que va). Un frente de
// onda recorre la figura de izquierda a derecha y cada punto pasa de A a B cuando
// la onda lo alcanza. Todo lo demás pasa en la GPU, en el vertex shader:
//
//   · ruido simplex 3D  -> "respiración": los puntos nunca se quedan quietos
//   · temperatura       -> cuánto desorden (ruido grande) se le suma a la figura
//   · puntero           -> repulsión suave alrededor del cursor
//   · pulso (clic)      -> onda circular que empuja los puntos y se apaga
//   · yaw / tilt        -> giro 3D continuo de las figuras que lo piden (spin)
//
// No hay física con estado (cada punto es función del tiempo), por eso es barato:
// 20 000 puntos corren bien incluso en gráficas integradas. Si más adelante se
// quiere inercia real (resortes, colisiones), se pasa a GPGPU con texturas flotantes.
//
// Ruido simplex 3D: Ashima Arts / Stefan Gustavson (licencia MIT).

const SIMPLEX = `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 105.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

const VERT = `#version 300 es
precision highp float;
${SIMPLEX}
in vec3 aA; in vec3 aB; in float sA; in float sB; in float aSeed;
in vec4 aCA; in vec4 aCB;  // color propio de cada punto (rgb) y cuánto pesa (a); 0 = usa la tinta general
in float aFx;              // < 0: punto de "energía" que viaja hacia la figura; -aFx es su desfase (0..1)
uniform float uClock;      // segundos
uniform vec4 uRectA;      // cx, cy, alto (px), aspecto  -> dónde vive la figura A en pantalla
uniform vec4 uRectB;
uniform vec2 uView;       // tamaño del canvas en px CSS
uniform float uMix;       // 0 = A, 1 = B (avance de la onda)
uniform float uTime;
uniform float uYaw;       // giro acumulado
uniform vec2  uSpin;      // cuánto gira cada figura (0 = fija)
uniform vec2  uAgit;      // agitación base de cada figura
uniform vec2  uUsaTemp;   // si cada figura obedece a la temperatura
uniform float uTemp;      // 0..1
uniform float uDpr;
uniform float uRespira;   // amplitud base de la respiración (px)
uniform vec3  uPuntero;   // x, y (px), fuerza 0..1
uniform float uRadio;     // radio de influencia del puntero (px)
uniform vec4  uPulso;     // x, y (px), edad (s), activo 0/1
uniform float uBanda;     // ancho del frente de onda (0.05 = tajante, 1 = muy difuso)
uniform int   uModo;      // transición: 0 barrido izq→der, 1 radial desde el centro, 2 aleatoria
uniform float uVuelo;     // cuánto se "sueltan" los puntos en pleno viaje (px)
uniform float uEmpuje;    // fuerza de repulsión del puntero
uniform float uRoll;      // ángulo acumulado de las figuras con giro = 2 (rotación en el plano)
out float vTam; out float vLuz; out vec4 vCol; out float vAlfa;

vec3 rotY(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}
vec3 gira(vec3 p,float g){
  if(g>1.5&&g<2.5){ float c=cos(uRoll),s=sin(uRoll); return vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z); } // giro 2: en el plano (engranajes, ruedas)
  if(g>3.5){ vec3 v=rotY(p,0.42+sin(uClock*0.8)*0.26); v=vec3(v.x,v.y*0.985-v.z*0.17,v.y*0.17+v.z*0.985); return vec3(v.xy/(1.0-v.z*0.55),v.z); } // giro 4: se balancea
  float cont=g>2.5?1.0:0.0, k=min(g,1.0);                                                   // giro 3: 3D que además rota solo
  vec3 q=rotY(p,uYaw*k+uRoll*cont); float a=0.38*k,c=cos(a),s=sin(a);                        // giro 1: 3D con el scroll y el puntero
  return vec3(q.x,q.y*c-q.z*s,q.y*s+q.z*c);
}
vec2 aPantalla(vec3 p,vec4 r){return r.xy+vec2(p.x,-p.y)*r.z;}

void main(){
  // 1) La onda decide CUÁNDO sale cada punto: w en [0,1] es su "turno" (0 sale primero, 1 al final).
  float banda=uBanda;
  float w;
  if(uModo==1)      w=clamp(length(aB.xy)/max(0.5,uRectB.w*0.5),0.0,1.0)*0.85+aSeed*0.15;   // radial
  else if(uModo==2) w=aSeed;                                                              // aleatoria
  else              w=clamp(aB.x/max(uRectB.w,0.001)+0.5,0.0,1.0)*0.85+aSeed*0.15;         // barrido
  float t=clamp((uMix*(1.0+banda)-w)/banda,0.0,1.0);
  t=t*t*(3.0-2.0*t);

  vec3 ga=gira(aA,uSpin.x), gb=gira(aB,uSpin.y);
  vec2 p=mix(aPantalla(ga,uRectA),aPantalla(gb,uRectB),t);

  // 2) Respiración: ruido continuo. Es lo que mantiene el movimiento una vez hay forma.
  vec3 base=mix(aA,aB,t);
  vec3 q=vec3(base.xy*1.6+aSeed*0.12,uTime);   // vecinos se mueven juntos: ondula, no vibra
  vec2 n=vec2(snoise(q),snoise(q+vec3(17.1,-9.3,4.7)));
  n+=0.5*vec2(snoise(q*2.03+3.1),snoise(q*2.03-7.7));
  float escala=mix(uRectA.z,uRectB.z,t);
  float temp=mix(uUsaTemp.x,uUsaTemp.y,t)*uTemp;
  float desorden=max(0.0,temp-0.15)/0.85;
  float vuelo=sin(t*3.14159265);                 // en pleno viaje, más suelto
  p+=n*(uRespira*mix(uAgit.x,uAgit.y,t)+desorden*desorden*escala*0.4+vuelo*uVuelo);

  // 3) Puntero: empuja los puntos cercanos y los deja volver.
  vec2 d=p-uPuntero.xy; float r=length(d);
  float f=smoothstep(uRadio,0.0,r)*uPuntero.z;
  p+=((d/max(r,1.0))*f*f*uRadio*0.35 + vec2(-d.y,d.x)/max(r,1.0)*f*6.0)*uEmpuje;

  // 4) Pulso (clic): un anillo que sale del clic y se apaga.
  if(uPulso.w>0.5){
    vec2 e=p-uPulso.xy; float re=length(e);
    float anillo=exp(-pow((re-uPulso.z*620.0)/46.0,2.0))*exp(-uPulso.z*1.8);
    p+=(e/max(re,1.0))*anillo*70.0;
  }

  // 5) Tamaño: lo de atrás se ve más chico en las figuras que giran.
  float za=((uSpin.x>0.0&&uSpin.x<1.5)||(uSpin.x>2.5&&uSpin.x<3.5))?clamp(0.62+ga.z*1.25,0.28,1.15):1.0;
  float zb=((uSpin.y>0.0&&uSpin.y<1.5)||(uSpin.y>2.5&&uSpin.y<3.5))?clamp(0.62+gb.z*1.25,0.28,1.15):1.0;
  float tam=mix(sA*za,sB*zb,t)*(1.0-0.3*temp);
  float entra=1.0;
  if(aFx<0.0){                                   // energía: nace lejos, se acerca en espiral y se funde con la figura
    float fase=fract(uClock*0.34-aFx);           // llega desde la derecha (el futuro) por una franja angosta
    p+=vec2(pow(1.0-fase,1.3)*(14.0+52.0*fract(aSeed*13.7)), sin(aSeed*47.0+fase*7.0)*7.0*(1.0-fase))*t;
    entra=smoothstep(0.0,0.3,fase)*(1.0-smoothstep(0.93,1.0,fase));
  }
  // Nada de puntos menores de ~2 px: al moverse titilan. Se dibujan a 2 px con menos opacidad.
  vAlfa=clamp(tam*uDpr/2.0,0.0,1.0)*entra;
  vTam=tam<=0.0?0.0:max(tam*uDpr,2.0); vLuz=mix(za,zb,t); vCol=mix(aCA,aCB,t);
  gl_PointSize=vTam;
  gl_Position=vTam<0.05?vec4(2.0,2.0,2.0,1.0):vec4(p.x/uView.x*2.0-1.0,1.0-p.y/uView.y*2.0,0.0,1.0);
}`;

const FRAG = `#version 300 es
precision mediump float;
uniform vec3 uTinta; uniform vec3 uAcento; uniform float uAcentoMezcla;
in float vTam; in float vLuz; in vec4 vCol; in float vAlfa; out vec4 salida;
void main(){
  float d=length(gl_PointCoord-0.5);
  float aa=1.4/max(vTam,1.0);
  float a=(1.0-smoothstep(0.5-aa,0.5,d))*vAlfa;
  if(a<=0.0) discard;
  vec3 c=mix(uTinta,uAcento,uAcentoMezcla*clamp(vLuz-0.4,0.0,1.0));
  c=mix(c,vCol.rgb,vCol.a);
  salida=vec4(c*a,a);
}`;

function compilar(gl, tipo, src) {
  const s = gl.createShader(tipo);
  gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}

const suave = (x) => x * x * (3 - 2 * x);

/** Cuántos puntos aguanta el equipo. */
export function presupuesto(gl) {
  const celular = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  let puntos = 20000;
  if ((navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 4) <= 4) puntos = 14000;
  if (celular) puntos = 8000;
  return { puntos, celular, punto: celular ? 1.7 : 2.1, dpr: Math.min(devicePixelRatio || 1, celular ? 1.5 : 2) };
}

export function crearParticulas(canvas, opciones = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return null;
  const conf = presupuesto(gl);
  // NMAX = puntos reservados en la GPU; N = cuántos se usan ahora (se puede bajar/subir sin recrear nada).
  const NMAX = opciones.puntos || conf.puntos;
  let N = NMAX;
  let dpr = conf.dpr;

  const prog = gl.createProgram();
  gl.attachShader(prog, compilar(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compilar(gl, gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);

  const U = {};
  const nUn = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < nUn; i++) { const nombre = gl.getActiveUniform(prog, i).name; U[nombre] = gl.getUniformLocation(prog, nombre); }

  // Buffers: A, B (3 floats), tamaños sA, sB, semilla.
  const aA = new Float32Array(NMAX * 3), aB = new Float32Array(NMAX * 3);
  const sA = new Float32Array(NMAX), sB = new Float32Array(NMAX), semilla = new Float32Array(NMAX);
  for (let i = 0; i < NMAX; i++) semilla[i] = Math.random();
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const buf = (datos, nombre, comps, dinamico = true, tipo = gl.FLOAT, normalizado = false) => {
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, datos, dinamico ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, nombre);
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, comps, tipo, normalizado, 0, 0);
    return { b, datos };
  };
  const bA = buf(aA, 'aA', 3), bB = buf(aB, 'aB', 3), bSA = buf(sA, 'sA', 1), bSB = buf(sB, 'sB', 1);
  buf(semilla, 'aSeed', 1, false);
  const cA = new Uint8Array(NMAX * 4), cB = new Uint8Array(NMAX * 4), fx = new Float32Array(NMAX);
  const bCA = buf(cA, 'aCA', 4, true, gl.UNSIGNED_BYTE, true), bCB = buf(cB, 'aCB', 4, true, gl.UNSIGNED_BYTE, true), bFx = buf(fx, 'aFx', 1);
  // Carga color y latido de una figura en B (si la figura no trae, quedan en cero).
  const ponerExtras = (forma) => {
    cB.fill(0); if (forma.color) cB.set(forma.color.subarray(0, Math.min(forma.color.length, cB.length)));
    fx.fill(0); if (forma.fx) fx.set(forma.fx.subarray(0, Math.min(forma.fx.length, fx.length)));
  };
  const subirExtras = () => { subir(bCA); subir(bCB); subir(bFx); };
  const subir = (o) => { gl.bindBuffer(gl.ARRAY_BUFFER, o.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, o.datos); };

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  // Estado ------------------------------------------------------------------
  const tinta = opciones.tinta || [0.93, 0.92, 0.9];
  const acento = opciones.acento || [0.46, 0.86, 0.78];
  gl.uniform3f(U.uTinta, ...tinta);
  gl.uniform3f(U.uAcento, ...acento);
  gl.uniform1f(U.uAcentoMezcla, opciones.acentoMezcla ?? 0.6);

  let elA = null, elB = null, mezcla = 1, reducido = false, temp = 0.3;
  let fase = Math.random() * 10, yaw = 0, yawPuntero = 0;
  let spin = [0, 0], agit = [1, 1], usaTemp = [0, 0];
  let raf = 0, ultimo = 0, scrollPrev = scrollY, velScroll = 0, tiempos = [];
  const puntero = { x: -9999, y: -9999, fuerza: 0, objetivo: 0 };
  const pulso = { x: 0, y: 0, edad: 99 };
  let formaB = null, ultimoCrear = null, alCambiar = () => {};
  let roll = 0, reloj = 0;
  // Parámetros que se pueden cambiar en vivo (ver laboratorio.html). Valores por defecto = los de la página.
  const par = {
    duracion: 2.4,     // s que tarda la onda en recorrer la figura
    banda: 0.35,       // ancho del frente de onda
    modo: 0,           // 0 barrido, 1 radial, 2 aleatoria
    respira: 1.5,      // px de "respiración" de cada punto (ruido simplex)
    vuelo: 24,         // px extra de dispersión mientras viaja
    empuje: 1,         // fuerza del puntero
    radio: conf.celular ? 90 : 140, // radio de influencia del puntero (px)
    tam: 1,            // factor del tamaño de los puntos
    giroPlano: 0.35,   // rad/s de las figuras con giro = 2
    forzarTemp: false, // true: todas las figuras obedecen a la temperatura
  };
  const MODOS = ['barrido', 'radial', 'aleatoria'];
  // "Turno" de salida de cada punto (0 sale primero, 1 al final). DEBE coincidir con el vertex shader.
  function turno(i, aspecto) {
    if (par.modo === 2) return semilla[i];
    const x = aB[i * 3], y = aB[i * 3 + 1];
    const base = par.modo === 1 ? Math.min(1, Math.hypot(x, y) / Math.max(0.5, aspecto * 0.5))
      : Math.min(1, Math.max(0, x / Math.max(aspecto, 0.001) + 0.5));
    return base * 0.85 + semilla[i] * 0.15;
  }

  function rectDe(el) {
    const r = el && el.isConnected ? el.getBoundingClientRect() : null;
    if (!r || r.width < 2 || r.height < 2) return { cx: innerWidth / 2, cy: innerHeight / 2, h: innerHeight * 0.6, a: innerWidth / (innerHeight * 0.6), w: innerWidth };
    return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, h: r.height, a: r.width / r.height, w: r.width };
  }

  function redimensionar() {
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
    canvas.style.width = innerWidth + 'px'; canvas.style.height = innerHeight + 'px';
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.uView, innerWidth, innerHeight);
    gl.uniform1f(U.uDpr, dpr);
  }
  redimensionar();

  // Si se interrumpe una transición, el estado visible actual pasa a ser la nueva A.
  function congelar() {
    const ra = rectDe(elA), rb = rectDe(elB), banda = par.banda;
    const wB = rb.w / rb.h; // ancho de la figura en unidades normalizadas
    for (let i = 0; i < N; i++) {
      const t = suave(Math.min(1, Math.max(0, (mezcla * (1 + banda) - turno(i, wB)) / banda)));
      const xa = ra.cx + aA[i * 3] * ra.h, ya = ra.cy - aA[i * 3 + 1] * ra.h;
      const xb = rb.cx + aB[i * 3] * rb.h, yb = rb.cy - aB[i * 3 + 1] * rb.h;
      aA[i * 3] = ((xa + (xb - xa) * t) - rb.cx) / rb.h;
      aA[i * 3 + 1] = -((ya + (yb - ya) * t) - rb.cy) / rb.h;
      aA[i * 3 + 2] += (aB[i * 3 + 2] - aA[i * 3 + 2]) * t;
      sA[i] += (sB[i] - sA[i]) * t;
      for (let k = i * 4; k < i * 4 + 4; k++) cA[k] += (cB[k] - cA[k]) * t;
    }
    if (mezcla >= 0.5) { agit[0] = agit[1]; usaTemp[0] = usaTemp[1]; spin[0] = spin[1]; }
  }

  function irA(el, crear) {
    ultimoCrear = { el, crear };
    const r = rectDe(el);
    const forma = crear(N, r.a, r.h, conf.punto * par.tam);
    const primera = !elB;
    if (elB) { congelar(); elA = elB; } else { aA.set(forma.pos); sA.fill(0); elA = el; }
    ponerExtras(forma); if (primera) cA.set(cB);
    elB = el; formaB = forma;
    aB.set(forma.pos); sB.set(forma.tam);
    subir(bA); subir(bB); subir(bSA); subir(bSB); subirExtras();
    agit[1] = forma.agit; usaTemp[1] = par.forzarTemp ? 1 : forma.temp; spin[1] = forma.giro;
    mezcla = reducido ? 1 : 0;
    alCambiar(forma, el);
    if (reducido) dibujar();
    return forma;
  }

  // Cambió el ancho: se regenera la figura actual con su nuevo aspecto.
  let tRes = 0, anchoPrev = innerWidth;
  addEventListener('resize', () => {
    redimensionar();
    clearTimeout(tRes);
    tRes = setTimeout(() => {
      if (!ultimoCrear || Math.abs(innerWidth - anchoPrev) < 2) return;
      anchoPrev = innerWidth;
      const r = rectDe(ultimoCrear.el);
      const f = ultimoCrear.crear(N, r.a, r.h, conf.punto * par.tam);
      aA.set(f.pos); aB.set(f.pos); sA.set(f.tam); sB.set(f.tam);
      ponerExtras(f); cA.set(cB);
      subir(bA); subir(bB); subir(bSA); subir(bSB); subirExtras();
      elA = elB = ultimoCrear.el; mezcla = 1; formaB = f;
      if (reducido) dibujar();
    }, 220);
  });

  // Entradas --------------------------------------------------------------------
  addEventListener('pointermove', (e) => {
    puntero.x = e.clientX; puntero.y = e.clientY; puntero.objetivo = 1;
    yawPuntero = (e.clientX / innerWidth - 0.5) * 0.5;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { puntero.objetivo = 0; });
  addEventListener('pointerdown', (e) => {
    if (e.target.closest('a,button,input,select,textarea,summary,model-viewer,iframe,video,dialog')) return;
    pulso.x = e.clientX; pulso.y = e.clientY; pulso.edad = 0;
  }, { passive: true });

  function dibujar() {
    const ra = rectDe(elA), rb = rectDe(elB);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(U.uRectA, ra.cx, ra.cy, ra.h, ra.a);
    gl.uniform4f(U.uRectB, rb.cx, rb.cy, rb.h, rb.a);
    gl.uniform1f(U.uMix, mezcla); gl.uniform1f(U.uTime, fase); gl.uniform1f(U.uYaw, yaw);
    gl.uniform2f(U.uSpin, spin[0], spin[1]); gl.uniform2f(U.uAgit, agit[0], agit[1]);
    gl.uniform2f(U.uUsaTemp, usaTemp[0], usaTemp[1]); gl.uniform1f(U.uTemp, temp);
    gl.uniform3f(U.uPuntero, puntero.x, puntero.y, puntero.fuerza);
    gl.uniform4f(U.uPulso, pulso.x, pulso.y, pulso.edad, pulso.edad < 3 ? 1 : 0);
    gl.uniform1f(U.uBanda, par.banda); gl.uniform1i(U.uModo, par.modo); gl.uniform1f(U.uVuelo, par.vuelo);
    gl.uniform1f(U.uEmpuje, par.empuje); gl.uniform1f(U.uRadio, par.radio); gl.uniform1f(U.uRoll, roll); gl.uniform1f(U.uClock, reloj);
    gl.drawArrays(gl.POINTS, 0, N);
  }

  function cuadro(ahora) {
    raf = requestAnimationFrame(cuadro);
    const dt = Math.min(0.05, (ahora - (ultimo || ahora)) / 1000); ultimo = ahora;
    fase += dt * (0.06 * (1 + agit[1] * 0.12) + usaTemp[1] * temp * 0.5);
    const dy = scrollY - scrollPrev; scrollPrev = scrollY;
    velScroll += (Math.min(80, Math.abs(dy)) - velScroll) * Math.min(1, dt * 6);
    gl.uniform1f(U.uRespira, par.respira + velScroll * 0.22);   // el scroll agita la nube
    roll += dt * par.giroPlano; reloj += dt;
    const yawObj = yawPuntero + (scrollY / innerHeight) * 1.1 + Math.sin(fase * 1.7) * 0.12;
    yaw += (yawObj - yaw) * Math.min(1, dt * 3);
    puntero.fuerza += (puntero.objetivo - puntero.fuerza) * Math.min(1, dt * 5);
    if (pulso.edad < 3) pulso.edad += dt;
    if (mezcla < 1) mezcla = Math.min(1, mezcla + dt / par.duracion);
    dibujar();
    // Si el equipo no da, baja la densidad de píxeles (no la cantidad de puntos).
    tiempos.push(dt);
    if (tiempos.length >= 90) {
      const prom = tiempos.reduce((s, v) => s + v, 0) / tiempos.length; tiempos = [];
      if (prom > 0.024 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); redimensionar(); }
    }
  }
  const arrancar = () => { if (!raf && !reducido && !document.hidden) { ultimo = 0; raf = requestAnimationFrame(cuadro); } };
  const parar = () => { cancelAnimationFrame(raf); raf = 0; };
  document.addEventListener('visibilitychange', () => (document.hidden ? parar() : arrancar()));
  gl.uniform1f(U.uRespira, par.respira);

  // Vuelve a generar la figura actual (tras cambiar N o el tamaño) y repite la transición desde cero.
  function regenerar(conTransicion = true) {
    if (!ultimoCrear) return;
    const { el, crear } = ultimoCrear;
    if (conTransicion) { irA(el, crear); return; }
    const r = rectDe(el), f = crear(N, r.a, r.h, conf.punto * par.tam);
    aA.set(f.pos); aB.set(f.pos); sA.set(f.tam); sB.set(f.tam);
    ponerExtras(f); cA.set(cB);
    subir(bA); subir(bB); subir(bSA); subir(bSB); subirExtras();
    elA = elB = el; mezcla = 1; formaB = f; alCambiar(f, el);
    agit[0] = agit[1] = f.agit; spin[0] = spin[1] = f.giro; usaTemp[0] = usaTemp[1] = par.forzarTemp ? 1 : f.temp;
  }

  return {
    get N() { return N; }, NMAX, conf, irA, regenerar, arrancar, parar, MODOS,
    parametros: par,
    /** Cambia parámetros en vivo. Cambiar `tam` o `forzarTemp` pide regenerar(); cambiar puntos usa setPuntos(). */
    setParametros(o) { Object.assign(par, o); if (reducido) dibujar(); },
    setPuntos(n) { N = Math.max(100, Math.min(NMAX, Math.round(n))); },
    get forma() { return formaB; },
    alCambiar(fn) { alCambiar = fn; },
    setTemperatura(v) { temp = v; if (reducido) dibujar(); },
    setReducido(v) { reducido = v; if (v) { parar(); mezcla = 1; if (elB) dibujar(); } else arrancar(); },
  };
}
