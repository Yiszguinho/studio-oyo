// O fio de ouro: um tubo metálico que muda de curvatura (onda → cacho → mola).
// k = 0 ondulado, 1 cacheado, 2 crespo; valores entre eles fazem a passagem.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const raiz = document.documentElement;
const semMov = raiz.classList.contains('rm');
const celular = matchMedia('(max-width: 900px)').matches;
const OYO = (window.OYO = window.OYO || { k: 0 });

// amplitude (r), ciclos por unidade (w) e quanto o traço volta sobre si para fechar o laço (g)
const TAB = [
  { r: 0.46, w: 0.46, g: 0.0 },
  { r: 0.40, w: 1.0, g: 2.1 },
  { r: 0.17, w: 3.3, g: 2.8 },
];
const suave = (f) => f * f * (3 - 2 * f);
// celular: enquanto o dedo rola a página, cada fio é redesenhado um quadro sim, um não
let ultRol = -1e9;
if (celular) addEventListener('scroll', () => { ultRol = performance.now(); }, { passive: true });
const pula = (o, t) => celular && t - ultRol < 160 && (o.salto = !o.salto);
function medidas(k, o) {
  const i = Math.min(1, Math.max(0, Math.floor(k)));
  const f = suave(Math.min(1, Math.max(0, k - i)));
  const a = TAB[i], b = TAB[i + 1];
  o.r = a.r + (b.r - a.r) * f; o.w = a.w + (b.w - a.w) * f; o.g = a.g + (b.g - a.g) * f;
  return o;
}

class Fio {
  constructor(canvas, { alt, raio, kDe, vel = 0.22, escala = 1 }) {
    this.canvas = canvas; this.alt = alt; this.raio = raio; this.kDe = kDe; this.vel = vel; this.escala = escala;
    this.fase = 0; this.visivel = false; this.t0 = 0; this.M = 8;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }));
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.outputColorSpace = THREE.SRGBColorSpace;
    this.cena = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    this.cena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    const luz = new THREE.DirectionalLight(0xffe2b0, 1.6); luz.position.set(-2, 3, 4); this.cena.add(luz);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30); this.cam.position.z = 8;
    this.mat = new THREE.MeshStandardMaterial({ color: 0xe6b25a, metalness: 1, roughness: 0.27, envMapIntensity: 1.25 });
    this.malha = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.malha.frustumCulled = false;
    this.malha.rotation.x = 0.22; this.cena.add(this.malha);
    this._tamanho();
    new ResizeObserver(() => { this._tamanho(); this._quadro(performance.now(), true); }).observe(canvas);
    new IntersectionObserver((e) => { this.visivel = e[0].isIntersecting; if (this.visivel) this._liga(); }, { rootMargin: '120px' }).observe(canvas);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this._liga(); });
  }

  _tamanho() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, celular ? 1.5 : 2, 2560 / innerWidth));
    this.renderer.setSize(w, h, false);
    const alt = this.alt, larg = alt * (w / h);
    Object.assign(this.cam, { left: -larg / 2, right: larg / 2, top: alt / 2, bottom: -alt / 2 }); this.cam.updateProjectionMatrix();
    this.L = larg + 1.6;
    const N = Math.max(240, Math.min(3400, Math.ceil(this.L * 64)));
    if (N !== this.N) this._malha(N);
  }

  _malha(N) {
    this.N = N; const M = this.M, n = (N + 1) * (M + 1);
    this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3);
    this.cx = new Float32Array(N + 1); this.cy = new Float32Array(N + 1); this.cz = new Float32Array(N + 1); this.fi = new Float32Array(N + 1);
    const idx = new Uint32Array(N * M * 6); let p = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const a = i * (M + 1) + j, b = a + M + 1;
      idx[p++] = a; idx[p++] = b; idx[p++] = a + 1; idx[p++] = a + 1; idx[p++] = b; idx[p++] = b + 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.malha.geometry.dispose(); this.malha.geometry = g;
  }

  _forma() {
    const { N, M, L, cx, cy, cz, fi, pos, nor } = this, ds = L / N, m = {}, e = this.escala, raio = this.raio;
    let soma = 0;
    for (let i = 0; i <= N; i++) { medidas(this.kDe(i / N), m); fi[i] = soma; soma += 6.283185 * (m.w / e) * ds; }
    const meio = fi[N >> 1] - this.fase;
    for (let i = 0; i <= N; i++) {
      medidas(this.kDe(i / N), m);
      const f = fi[i] - meio, s = (i / N - 0.5) * L, r = m.r * e, E = (m.g / (6.283185 * m.w)) * e;
      cx[i] = s - E * Math.sin(f); cy[i] = r * Math.cos(f); cz[i] = 0.5 * r * Math.min(1, m.g) * Math.sin(f);
    }
    let q = 0;
    for (let i = 0; i <= N; i++) {
      const a = Math.max(0, i - 1), b = Math.min(N, i + 1);
      let tx = cx[b] - cx[a], ty = cy[b] - cy[a], tz = cz[b] - cz[a];
      let tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      // binormal = T × Z; normal = B × T
      let bx = ty, by = -tx; const bl = Math.hypot(bx, by) || 1; bx /= bl; by /= bl;
      const nx = by * tz, ny = -bx * tz, nz = bx * ty - by * tx;
      for (let j = 0; j <= M; j++) {
        const ang = (j / M) * 6.283185, c = Math.cos(ang), sn = Math.sin(ang);
        const ox = c * bx + sn * nx, oy = c * by + sn * ny, oz = sn * nz;
        pos[q] = cx[i] + raio * ox; pos[q + 1] = cy[i] + raio * oy; pos[q + 2] = cz[i] + raio * oz;
        nor[q] = ox; nor[q + 1] = oy; nor[q + 2] = oz; q += 3;
      }
    }
    const g = this.malha.geometry; g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
  }

  _quadro(t, forcar) {
    const dt = Math.min(0.05, (t - (this.t0 || t)) / 1000); this.t0 = t;
    if (!semMov) this.fase += dt * (this.vel + (OYO.fluxo || 0));
    this._forma(); this.renderer.render(this.cena, this.cam);
    if (forcar) return;
  }

  _liga() {
    if (this.rodando || semMov) { if (semMov) this._quadro(performance.now(), true); return; }
    this.rodando = true; this.t0 = 0;
    const passo = (t) => {
      if (!this.visivel || document.hidden) { this.rodando = false; return; }
      if (!pula(this, t)) this._quadro(t);
      requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }
}

// O anel: o mesmo fio, fechado em círculo em volta da chamada final, com as três curvaturas num traço só
// (um terço de ondas, um de cachos, um de molas). Voltas inteiras em cada modo, para o círculo fechar.
const MODOS = [
  { n: 20, r: 0.05, z: 0.045, e: 0 },
  { n: 26, r: 0.075, z: 0.045, e: 0.058 },
  { n: 54, r: 0.06, z: 0.03, e: 0.045 },
];
const INCL = 0.94;
const lim = (v) => Math.min(1, Math.max(0, v));

class Anel {
  constructor(canvas) {
    this.canvas = canvas; this.N = celular ? 1500 : 2400; this.M = 8; this.raio = celular ? 0.019 : 0.011;
    this.visivel = false; this.t0 = 0;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }));
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.outputColorSpace = THREE.SRGBColorSpace;
    this.cena = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    this.cena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    const luz = new THREE.DirectionalLight(0xffe2b0, 1.6); luz.position.set(-2, 3, 4); this.cena.add(luz);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30); this.cam.position.z = 8;
    this.mat = new THREE.MeshStandardMaterial({ color: 0xe6b25a, metalness: 1, roughness: 0.27, envMapIntensity: 1.25 });
    const N = this.N, M = this.M, n = (N + 1) * (M + 1);
    this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3);
    this.cx = new Float32Array(N + 1); this.cy = new Float32Array(N + 1); this.cz = new Float32Array(N + 1); this.ang = new Float32Array(N + 1);
    const idx = new Uint32Array(N * M * 6); let p = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const a = i * (M + 1) + j, b = a + M + 1;
      idx[p++] = a; idx[p++] = b; idx[p++] = a + 1; idx[p++] = a + 1; idx[p++] = b; idx[p++] = b + 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.malha = new THREE.Mesh(g, this.mat); this.malha.frustumCulled = false;
    this.grupo = new THREE.Group(); this.grupo.rotation.x = -INCL; this.grupo.add(this.malha); this.cena.add(this.grupo);
    this._forma(); this._tamanho();
    new ResizeObserver(() => { this._tamanho(); this._quadro(performance.now()); }).observe(canvas);
    new IntersectionObserver((e) => { this.visivel = e[0].isIntersecting; if (this.visivel) this._liga(); }, { rootMargin: '80px' }).observe(canvas);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this._liga(); });
  }

  _tamanho() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, celular ? 1.5 : 2, 2560 / innerWidth));
    this.renderer.setSize(w, h, false);
    const larg = 2.34, alt = 2.34 * Math.cos(INCL) + 0.24;
    const u = Math.max(larg / (w * 0.95), alt / (h * 0.95));
    Object.assign(this.cam, { left: (-w * u) / 2, right: (w * u) / 2, top: (h * u) / 2, bottom: (-h * u) / 2 }); this.cam.updateProjectionMatrix();
  }

  _forma() {
    const { N, M, cx, cy, cz, ang, pos, nor, raio } = this;
    for (let i = 0; i <= N; i++) {
      const u = (i / N) % 1, t = u * 6.283185; let dr = 0, dz = 0, dt = 0;
      for (let q = 0; q < 3; q++) {
        // peso do modo neste trecho do círculo: cheio no seu terço, com passagem curta para os vizinhos
        let d = Math.abs(u - (q + 0.5) / 3); if (d > 0.5) d = 1 - d;
        const p = 1 - suave(lim((d - (1 / 6 - 0.035)) / 0.07));
        const m = MODOS[q], f = m.n * t; dr += p * m.r * Math.cos(f); dz += p * m.z * Math.sin(f); dt -= p * m.e * Math.sin(f);
      }
      const t2 = t + dt, rad = 1 + dr;
      ang[i] = t2; cx[i] = rad * Math.cos(t2); cy[i] = rad * Math.sin(t2); cz[i] = dz;
    }
    let q = 0;
    for (let i = 0; i <= N; i++) {
      const a = i === 0 ? N - 1 : i - 1, b = i === N ? 1 : i + 1;
      let tx = cx[b] - cx[a], ty = cy[b] - cy[a], tz = cz[b] - cz[a];
      const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      const ex = Math.cos(ang[i]), ey = Math.sin(ang[i]);
      // binormal = T × raio do anel; normal = B × T
      let bx = -tz * ey, by = tz * ex, bz = tx * ey - ty * ex;
      const bl = Math.hypot(bx, by, bz) || 1; bx /= bl; by /= bl; bz /= bl;
      const nx = by * tz - bz * ty, ny = bz * tx - bx * tz, nz = bx * ty - by * tx;
      for (let j = 0; j <= M; j++) {
        const g = (j / M) * 6.283185, c = Math.cos(g), sn = Math.sin(g);
        const ox = c * bx + sn * nx, oy = c * by + sn * ny, oz = c * bz + sn * nz;
        pos[q] = cx[i] + raio * ox; pos[q + 1] = cy[i] + raio * oy; pos[q + 2] = cz[i] + raio * oz;
        nor[q] = ox; nor[q + 1] = oy; nor[q + 2] = oz; q += 3;
      }
    }
    const g = this.malha.geometry; g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
  }

  _quadro(t) {
    const dt = Math.min(0.05, (t - (this.t0 || t)) / 1000); this.t0 = t;
    if (!semMov) this.malha.rotation.z += dt * (0.09 + (OYO.fluxo || 0) * 0.3);
    this.renderer.render(this.cena, this.cam);
  }

  _liga() {
    if (this.rodando || semMov) { if (semMov) this._quadro(performance.now()); return; }
    this.rodando = true; this.t0 = 0;
    const passo = (t) => {
      if (!this.visivel || document.hidden) { this.rodando = false; return; }
      if (!pula(this, t)) this._quadro(t);
      requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }
}

// trecho plano em cada curvatura, com passagens curtas entre elas
const faixa = (u) => (u < 0.29 ? 0 : u < 0.39 ? (u - 0.29) / 0.1 : u < 0.62 ? 1 : u < 0.72 ? 1 + (u - 0.62) / 0.1 : 2);

function iniciar() {
  OYO.fios = {};
  const a = document.getElementById('fioFaixa'), b = document.getElementById('fioPalco'), c = document.getElementById('anel');
  try { if (c) { OYO.anel = new Anel(c); OYO.anel._quadro(performance.now()); } } catch (err) { if (c) c.style.display = 'none'; }
  try {
    if (a) OYO.fios.faixa = new Fio(a, { alt: 1.5, raio: 0.034, kDe: faixa, vel: 0.2, escala: 0.62 });
    if (b) OYO.fios.palco = new Fio(b, { alt: 1.9, raio: 0.036, kDe: () => OYO.k, vel: 0.3, escala: 1.25 });
    Object.values(OYO.fios).forEach((f) => f._quadro(performance.now(), true));
    addEventListener('oyo:k', () => { if (semMov && OYO.fios.palco) OYO.fios.palco._quadro(performance.now(), true); });
  } catch (err) {
    [a, b].forEach((c) => c && (c.style.display = 'none'));
  }
}
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', iniciar); else iniciar();
