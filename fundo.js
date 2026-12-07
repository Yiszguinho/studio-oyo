// Fundo vivo: mechas de fios dourados finos, em profundidades diferentes, atrás de todo o site.
// Elas vestem a curvatura escolhida (OYO.k) e andam em paralaxe com a rolagem e o mouse.
import * as THREE from 'three';

const raiz = document.documentElement;
const semMov = raiz.classList.contains('rm');
const celular = matchMedia('(max-width: 900px)').matches;
const OYO = (window.OYO = window.OYO || { k: 0 });
const cv = document.getElementById('fundoFios');

// amplitude, ciclos por unidade e quanto o traço volta sobre si (mais calmo que o fio principal)
const TAB = [
  { r: 0.5, w: 0.4, g: 0.0 },
  { r: 0.42, w: 0.8, g: 2.0 },
  { r: 0.2, w: 2.2, g: 2.7 },
];
const suave = (f) => f * f * (3 - 2 * f);
function medidas(k, o) {
  const i = Math.min(1, Math.max(0, Math.floor(k)));
  const f = suave(Math.min(1, Math.max(0, k - i)));
  const a = TAB[i], b = TAB[i + 1];
  o.r = a.r + (b.r - a.r) * f; o.w = a.w + (b.w - a.w) * f; o.g = a.g + (b.g - a.g) * f;
  return o;
}
function sorteio(s) { return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const VERT = `
uniform float uT, uR, uW, uG, uAsp, uTopo, uPasso, uAlfa;
attribute float aS;
attribute vec4 aM;   // ordem na página, profundidade, inclinação, semente
attribute vec3 aM2;  // posição lateral, tamanho, velocidade
attribute vec3 aF;   // lugar do fio dentro da mecha, atraso, brilho
varying float vA;
void main() {
  float d = -aM.y;
  float esc = d / 6.0 * aM2.y;
  float L = 0.91 * d * uAsp;
  float s = (aS - 0.5) * L;
  float f = 6.2831853 * (uW / esc) * s + aM.w * 40.0 + aF.y * 0.5 + uT * aM2.z;
  float r = uR * esc * (1.0 + aF.x * 0.12);
  float E = uG / (6.2831853 * uW) * esc;
  vec3 p = vec3(s - E * sin(f), r * cos(f), 0.5 * r * min(1.0, uG) * sin(f));
  p.y += aF.x * 0.085 * esc;
  p.y += sin(s * 0.55 / esc + uT * 0.22 + aM.w * 20.0) * 0.2 * esc;
  float c = cos(aM.z), sn = sin(aM.z);
  p.xy = mat2(c, sn, -sn, c) * p.xy;
  p += vec3(aM2.x * d * uAsp, uTopo - aM.x * uPasso, aM.y);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float ponta = smoothstep(0.0, 0.14, aS) * smoothstep(1.0, 0.86, aS);
  float brilho = pow(0.5 + 0.5 * sin(f + 1.1 + aF.x * 1.5), 3.0);
  float prof = clamp(1.3 - d / 13.0, 0.3, 1.0);
  vA = ponta * (0.08 + 0.55 * brilho) * (0.4 + 0.6 * aF.z) * prof * uAlfa;
}`;
const FRAG = `
precision mediump float;
uniform vec3 uCor; uniform float uLarg;
varying float vA;
void main() {
  // mais discreto na coluna central, onde fica o texto
  float lado = abs(gl_FragCoord.x / uLarg - 0.5);
  gl_FragColor = vec4(uCor, vA * mix(0.5, 1.0, smoothstep(0.1, 0.42, lado)));
}`;

function iniciar() {
  if (!cv) return;
  const MECHAS = celular ? 10 : 12, FILS = celular ? 14 : 30;
  const V = 1.456, PAR = semMov ? 0 : celular ? 0.5 : 1, ALFA = celular ? 0.5 : 0.56;

  const renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  const cena = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
  const U = {
    uT: { value: 0 }, uR: { value: 0.5 }, uW: { value: 0.4 }, uG: { value: 0 }, uAsp: { value: 1 },
    uTopo: { value: 2.4 }, uPasso: { value: 1.5 }, uAlfa: { value: celular ? 0.5 : 0.56 }, uLarg: { value: 1 },
    uCor: { value: new THREE.Color(0xe2ad5c) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
  const linhas = new THREE.LineSegments(new THREE.BufferGeometry(), mat); linhas.frustumCulled = false; cena.add(linhas);

  let PTS = 0;
  function montar(pts) {
    PTS = pts;
    const rd = sorteio(7231), n = MECHAS * FILS * PTS;
    const aS = new Float32Array(n), aM = new Float32Array(n * 4), aM2 = new Float32Array(n * 3), aF = new Float32Array(n * 3);
    const idx = new Uint32Array(MECHAS * FILS * (PTS - 1) * 2);
    let q = 0, p = 0;
    for (let m = 0; m < MECHAS; m++) {
      const ordem = m + (rd() - 0.5) * 0.5, prof = -(4.6 + rd() * 8.2), incl = -0.16 + (rd() - 0.5) * 0.3, sem = rd();
      const lado = (rd() - 0.5) * 0.2, tam = 0.6 + rd() * 0.75, vel = (0.1 + rd() * 0.12) * (rd() < 0.5 ? -1 : 1);
      for (let j = 0; j < FILS; j++) {
        const lugar = (j / (FILS - 1)) * 2 - 1 + (rd() - 0.5) * 0.12, atraso = rd() - 0.5, brilho = rd();
        const base = q;
        for (let i = 0; i < PTS; i++, q++) {
          aS[q] = i / (PTS - 1);
          aM.set([ordem, prof, incl, sem], q * 4); aM2.set([lado, tam, vel], q * 3); aF.set([lugar, atraso, brilho], q * 3);
          if (i < PTS - 1) { idx[p++] = base + i; idx[p++] = base + i + 1; }
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
    g.setAttribute('aM', new THREE.BufferAttribute(aM, 4));
    g.setAttribute('aM2', new THREE.BufferAttribute(aM2, 3));
    g.setAttribute('aF', new THREE.BufferAttribute(aF, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    linhas.geometry.dispose(); linhas.geometry = g;
  }

  let sujo = true;
  // altura da tela que não muda quando a barra do navegador do celular some (a do canvas, em lvh)
  const altTela = () => cv.clientHeight || innerHeight;
  function medir() {
    const paginas = Math.max(1, (document.documentElement.scrollHeight - altTela()) / altTela());
    U.uPasso.value = (V * PAR * paginas + 6.4) / MECHAS;
    sujo = true;
  }
  function tamanho() {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, celular ? 1 : 1.5, 2560 / innerWidth)); // celular: tela cheia redesenhada a cada rolagem, então menos pontos
    renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix(); U.uAsp.value = cam.aspect; U.uLarg.value = renderer.domElement.width;
    const pts = Math.max(140, Math.min(620, Math.ceil(20 * cam.aspect * 14)));
    if (!PTS || pts > PTS * 1.25 || pts < PTS * 0.6) montar(pts);
    medir();
  }
  tamanho();
  new ResizeObserver(tamanho).observe(cv);
  addEventListener('load', medir);
  if (window.ScrollTrigger) window.ScrollTrigger.addEventListener('refresh', medir);

  // mouse: a câmera desliza um pouco e as mechas mais próximas andam mais
  let mx = 0, my = 0, cx = 0, cy = 0;
  if (!celular && !semMov && matchMedia('(pointer: fine)').matches) {
    addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  }

  const m = {}; let kS = OYO.k, ultY = -1, ultK = -9, t0 = 0, tempo = 0;
  function laco(agora) { requestAnimationFrame(laco); if (document.hidden) { t0 = 0; return; } quadro(agora); }
  function quadro(agora) {
    const dt = Math.min(0.05, (agora - (t0 || agora)) / 1000); t0 = agora;
    const y = scrollY;
    // a curvatura escolhida vale até o fim da seção das curvaturas; depois o fundo relaxa até ondas leves
    let alvo = OYO.k;
    if (OYO.cenaFim && y > OYO.cenaFim) {
      const resto = Math.max(1, (document.documentElement.scrollHeight - altTela() - OYO.cenaFim) * 0.42);
      alvo += (0.3 - alvo) * suave(Math.min(1, (y - OYO.cenaFim) / resto));
    }
    kS += (alvo - kS) * (semMov ? 1 : 0.07);
    const parado = celular || semMov;
    if (parado && !sujo && y === ultY && Math.abs(kS - ultK) < 0.002) return;
    if (!parado) tempo += dt * (1 + Math.min(3, Math.abs(OYO.fluxo || 0) * 2.2));
    cx += (mx - cx) * 0.05; cy += (my - cy) * 0.05;
    medidas(kS, m); U.uR.value = m.r; U.uW.value = m.w; U.uG.value = m.g; U.uT.value = tempo;
    U.uAlfa.value = ALFA * (1 - 0.24 * Math.min(1, kS / 2));
    cam.position.set(cx * 0.5, -(y / altTela()) * V * PAR - cy * 0.32, 0);
    renderer.render(cena, cam);
    ultY = y; ultK = kS; sujo = false;
  }
  OYO.fundo = { forcar: () => { sujo = true; quadro(performance.now()); }, U };
  requestAnimationFrame(laco);
  cv.classList.add('ok');
}

try { iniciar(); } catch (err) { if (cv) cv.style.display = 'none'; }
