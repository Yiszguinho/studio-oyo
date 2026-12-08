// A logo em relevo: a própria imagem vira o relevo (o dourado é mais alto que a madeira)
// e uma luz passeia sobre ela, seguindo o mouse. A imagem original fica por baixo, intacta.
import * as THREE from 'three';

const raiz = document.documentElement;
const semMov = raiz.classList.contains('rm');
const celular = matchMedia('(max-width: 900px)').matches;
const cv = document.getElementById('relevo'), img = document.getElementById('logoTopo'), caixa = document.getElementById('placaTopo');

const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
// A tela tem o dobro da logo: no centro a logo real (uT), em volta a madeira dela estendida (uH), que some em alfa.
// A luz cai nas duas do mesmo jeito, então não existe borda de quadrado.
const FRAG = `
precision highp float;
uniform sampler2D uT; uniform sampler2D uH; uniform vec3 uLuz; uniform float uPx;
varying vec2 vUv;
vec4 amostra(vec2 uv, float vies) {
  vec4 h = texture2D(uH, uv, vies);
  vec2 q = uv * 2.0 - 0.5;
  vec2 e = min(q, 1.0 - q);
  float dentro = smoothstep(0.0, 0.022, min(e.x, e.y));
  vec3 lg = texture2D(uT, clamp(q, 0.0, 1.0), vies).rgb;
  return vec4(mix(h.rgb, lg, dentro), h.a);
}
float alt(vec2 uv) { return dot(amostra(uv, 1.2).rgb, vec3(0.45, 0.45, 0.1)); }
void main() {
  vec4 s = amostra(vUv, 0.0);
  vec3 c = s.rgb;
  float hx = alt(vUv + vec2(uPx, 0.0)) - alt(vUv - vec2(uPx, 0.0));
  float hy = alt(vUv + vec2(0.0, uPx)) - alt(vUv - vec2(0.0, uPx));
  vec3 n = normalize(vec3(-hx * 7.0, -hy * 7.0, 1.0));
  vec3 l = uLuz - vec3((vUv * 2.0 - 1.0) * 2.0, 0.0);
  float d2 = dot(l, l); l = normalize(l);
  float dif = max(dot(n, l), 0.0);
  float esp = pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 48.0);
  float metal = smoothstep(0.28, 0.6, dot(c, vec3(0.3, 0.59, 0.11)));
  float queda = 1.0 / (1.0 + 0.55 * d2);
  // a luz que passeia age no dourado e no miolo da logo; a madeira da borda e a de fora ficam com uma luz fixa,
  // senão o lado de onde a luz vem aparecia mais que os outros
  float parada = smoothstep(0.24, 0.5, length(vUv * 2.0 - 1.0)) * (1.0 - metal);
  float luz = mix(dif * queda, 0.26, parada);
  vec3 cor = c * (0.86 + 0.62 * luz) + vec3(1.0, 0.86, 0.58) * esp * queda * (0.2 * (1.0 - parada) + 0.9 * metal);
  gl_FragColor = vec4(cor * s.a, s.a);
}`;

function iniciar() {
  if (!cv || !img || !caixa) return;
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: true, premultipliedAlpha: true });
  renderer.setClearColor(0x000000, 0);
  const cena = new THREE.Scene(), cam = new THREE.Camera();
  const U = { uT: { value: null }, uH: { value: null }, uLuz: { value: new THREE.Vector3(-0.5, 0.45, 0.9) }, uPx: { value: 1 / 840 } };
  cena.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, blending: THREE.NoBlending })));

  let pronto = false, visivel = true, rodando = false, alvoX = -0.5, alvoY = 0.45, ultimoMouse = -1e9;
  function tamanho() {
    const w = cv.clientWidth; if (!w) return;
    // celular: a tela tem 3 pontos por px e a logo ocupa quase a largura toda; desenhar com menos deixava a logo borrada
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, celular ? 3 : 2, (celular ? 1640 : 1100) / w)); renderer.setSize(w, w, false);
    if (pronto) renderer.render(cena, cam);
  }
  new ResizeObserver(tamanho).observe(cv);

  const mouse = !semMov && matchMedia('(pointer: fine)').matches && matchMedia('(min-width: 901px)').matches;
  let giraX = null, giraY = null;
  if (mouse && window.gsap) {
    window.gsap.set(caixa, { transformPerspective: 900 });
    giraX = window.gsap.quickTo(caixa, 'rotationX', { duration: 0.9, ease: 'power3.out' });
    giraY = window.gsap.quickTo(caixa, 'rotationY', { duration: 0.9, ease: 'power3.out' });
    addEventListener('pointermove', (e) => {
      if (!visivel || raiz.classList.contains('abrindo')) return;
      const b = caixa.getBoundingClientRect(), mx = b.left + b.width / 2, my = b.top + b.height / 2;
      alvoX = Math.max(-1.7, Math.min(1.7, (e.clientX - mx) / (b.width * 0.9)));
      alvoY = Math.max(-1.7, Math.min(1.7, -(e.clientY - my) / (b.height * 0.9)));
      ultimoMouse = performance.now();
      giraY(Math.max(-1, Math.min(1, (e.clientX - mx) / (innerWidth * 0.5))) * 10);
      giraX(Math.max(-1, Math.min(1, (e.clientY - my) / (innerHeight * 0.5))) * -8);
    }, { passive: true });
  }

  // celular: sem mouse, a luz passeia sozinha (mais larga e mais rápida que no computador) e a logo inclina junto com ela.
  // 30 quadros por segundo, e espera enquanto o dedo rola a página.
  let ultRol = -1e9, ultQ = 0, incl = 0;
  const inclina = celular && !semMov && window.gsap ? window.gsap.quickSetter(caixa, 'css') : null;
  if (inclina) window.gsap.set(caixa, { transformPerspective: 900 });
  if (celular) addEventListener('scroll', () => { ultRol = performance.now(); }, { passive: true });
  function passo(t) {
    if (!visivel || document.hidden) { rodando = false; return; }
    if (celular && (t - ultRol < 160 || t - ultQ < 30)) { requestAnimationFrame(passo); return; }
    ultQ = t;
    if (celular) { alvoX = Math.cos(t * 0.00105) * 1.25; alvoY = Math.sin(t * 0.00079) * 0.85 + 0.15; }
    else if (t - ultimoMouse > 2600) { alvoX = Math.cos(t * 0.00042) * 0.85; alvoY = Math.sin(t * 0.00031) * 0.6 + 0.15; }
    const l = U.uLuz.value, f = celular ? 0.12 : 0.06; l.x += (alvoX - l.x) * f; l.y += (alvoY - l.y) * f;
    // durante a abertura a logo fica reta (a que voa pousa em cima dela); depois a inclinação entra aos poucos
    if (inclina) { incl += ((raiz.classList.contains('abrindo') ? 0 : 1) - incl) * 0.06; inclina({ rotationY: l.x * 4.6 * incl, rotationX: l.y * 4 * incl }); }
    renderer.render(cena, cam);
    requestAnimationFrame(passo);
  }
  function liga() {
    if (!pronto) return;
    if (semMov) { renderer.render(cena, cam); return; }
    if (!rodando) { rodando = true; requestAnimationFrame(passo); }
  }
  new IntersectionObserver((e) => { visivel = e[0].isIntersecting; if (visivel) liga(); }).observe(cv);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) liga(); });

  (window.OYO = window.OYO || { k: 0 }).relevo = { forcar: () => { if (pronto) renderer.render(cena, cam); }, U };
  const carga = new THREE.TextureLoader(), prepara = (tex) => { tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; return tex; };
  let faltam = 2;
  const chegou = () => { if (--faltam) return; pronto = true; tamanho(); liga(); cv.classList.add('ok'); };
  carga.load(img.currentSrc || img.src, (tex) => { U.uT.value = prepara(tex); chegou(); });
  carga.load('img/logo-halo.webp', (tex) => { U.uH.value = prepara(tex); chegou(); });
}

try { iniciar(); } catch (err) { if (cv) cv.style.display = 'none'; }
