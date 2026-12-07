/* Studio Oyó — interações. O 3D fica em fio.js. */
(function () {
  'use strict';
  var raiz = document.documentElement;
  var rm = raiz.classList.contains('rm');
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var OYO = (window.OYO = window.OYO || { k: 0 });
  var NUM = '5511922329793';

  /* ---------- WhatsApp: todos os botões com mensagem pronta ---------- */
  function ligarWa(a) { a.href = 'https://wa.me/' + (a.dataset.num || NUM) + '?text=' + encodeURIComponent(a.dataset.wa); }
  $$('[data-wa]').forEach(ligarWa);

  /* ---------- botão com letras que rolam ---------- */
  $$('.rola__t').forEach(function (t) {
    var txt = t.textContent; t.setAttribute('aria-label', txt); t.textContent = '';
    txt.split('').forEach(function (l, i) {
      var s = document.createElement('span'); s.className = 'rola__l'; s.setAttribute('aria-hidden', 'true');
      s.dataset.l = l; s.style.setProperty('--i', i); s.textContent = l; t.appendChild(s);
    });
  });

  var temGsap = !!(window.gsap && window.ScrollTrigger);
  var lenis = null;
  if (temGsap) {
    gsap.registerPlugin(ScrollTrigger);
    if (window.SplitText) gsap.registerPlugin(SplitText);
    ScrollTrigger.config({ ignoreMobileResize: true });
    // celular e telas de toque: a rolagem é a do próprio aparelho (sem Lenis), que não trava com a página pesada
    var toque = matchMedia('(max-width: 900px), (pointer: coarse)').matches;
    var impulso = 0; OYO.fluxo = 0;
    if (window.Lenis && !rm && !toque) {
      lenis = new Lenis({ lerp: 0.1 });
      ScrollTrigger.addEventListener('refresh', function () { lenis.resize(); });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
      lenis.on('scroll', function (e) { impulso = Math.max(-1.6, Math.min(1.6, (e.velocity || 0) * 0.03)); });
    } else if (!rm) {
      var yAnt = window.scrollY;
      addEventListener('scroll', function () { var y = window.scrollY; impulso = Math.max(-1.6, Math.min(1.6, (y - yAnt) * 0.03)); yAnt = y; }, { passive: true });
    }
    // os fios correm junto com a rolagem e voltam ao ritmo calmo quando ela para
    if (!rm) gsap.ticker.add(function () { OYO.fluxo += (impulso - OYO.fluxo) * 0.08; impulso *= 0.9; });
  }
  window.SITE = { lenis: lenis, state: OYO };
  window.__animOK = temGsap;
  if (!temGsap) { raiz.classList.remove('js', 'abrindo'); }

  /* ---------- topo ---------- */
  var topo = $('#topo'), logoTopo = $('#logoTopo'), flut = $('#flut'), barra = $('#progresso');
  // a altura da página é medida fora da rolagem (ler o layout a cada quadro de rolagem pesa no celular)
  var rolMax = 0, rolou = null;
  function medirRol() { rolMax = document.documentElement.scrollHeight - innerHeight; aoRolar(); }
  function aoRolar() {
    var y = window.scrollY, r = y > 24;
    if (r !== rolou) { rolou = r; topo.classList.toggle('rolou', r); }
    barra.style.transform = 'scaleX(' + (rolMax > 0 ? Math.min(1, y / rolMax) : 0) + ')';
  }
  addEventListener('scroll', aoRolar, { passive: true }); medirRol();
  addEventListener('load', medirRol); addEventListener('resize', medirRol);
  if (temGsap) ScrollTrigger.addEventListener('refresh', medirRol);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) {
      var fora = !e[0].isIntersecting;
      topo.classList.toggle('com-marca', fora); flut.classList.toggle('visivel', fora);
    }, { rootMargin: '-70px 0px 0px 0px' }).observe(logoTopo);
  } else { topo.classList.add('com-marca'); flut.classList.add('visivel'); }

  /* ---------- links internos: param rente ao título ---------- */
  function irPara(id, foco) {
    var sec = document.getElementById(id); if (!sec) return;
    var alvo = id === 'inicio' ? null : ($('.tit, .fim__h', sec) || sec);
    var y = 0;
    if (alvo) { var el = alvo, soma = 0; while (el) { soma += el.offsetTop; el = el.offsetParent; } y = Math.max(0, soma - topo.offsetHeight - 22); }
    if (temGsap) $$('.rv', sec).forEach(function (r) { gsap.set(r, { opacity: 1, y: 0 }); });
    if (lenis) lenis.scrollTo(y, { duration: 1.3 }); else window.scrollTo({ top: y, behavior: rm ? 'auto' : 'smooth' });
    if (foco && alvo) { alvo.setAttribute('tabindex', '-1'); alvo.focus({ preventScroll: true }); }
    history.replaceState(null, '', '#' + id);
  }
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest('a[href^="#"]'); if (!a) return;
    var id = a.getAttribute('href').slice(1); if (!id || !document.getElementById(id)) return;
    ev.preventDefault(); fecharMenu(); irPara(id, true);
  });

  /* seção ativa no menu */
  var linksMenu = $$('.topo__menu a');
  if ('IntersectionObserver' in window) {
    var obsSec = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        linksMenu.forEach(function (l) { l.classList.toggle('ativo', l.getAttribute('href') === '#' + e.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(function (s) { obsSec.observe(s); });
  }

  /* ---------- menu do celular ---------- */
  var gaveta = $('#gaveta'), abre = $('#abreMenu'), fecha = $('#fechaMenu'), principal = $('main'), rodape = $('.rodape');
  function abrirMenu() {
    gaveta.hidden = false; void gaveta.offsetWidth; gaveta.classList.add('aberta');
    abre.setAttribute('aria-expanded', 'true'); principal.inert = true; rodape.inert = true;
    if (lenis) lenis.stop(); fecha.focus();
  }
  function fecharMenu() {
    if (gaveta.hidden) return;
    gaveta.classList.remove('aberta'); abre.setAttribute('aria-expanded', 'false');
    principal.inert = false; rodape.inert = false; if (lenis) lenis.start();
    setTimeout(function () { gaveta.hidden = true; }, rm ? 0 : 450);
    if (document.activeElement && gaveta.contains(document.activeElement)) abre.focus();
  }
  abre.addEventListener('click', abrirMenu); fecha.addEventListener('click', fecharMenu);
  gaveta.addEventListener('click', function (e) { if (e.target === gaveta) fecharMenu(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fecharMenu(); });
  matchMedia('(max-width: 900px)').addEventListener('change', fecharMenu);

  /* ---------- abas de curvatura ----------
     As abas seguem a ordem dos rostos na logo: ondulado, crespo, cacheado. O fio usa k = 0 onda, 1 cacho, 2 mola,
     então cada aba diz o seu k em data-k (a do meio é 2, a da direita é 1). */
  var abas = $$('.curv__aba'), textos = $$('.curv__texto'), btCurv = $('#btCurv'), painel = $('#painelCurv');
  var atual = 0, cenaRolada = null;
  function marcar(i) {
    atual = i;
    abas.forEach(function (a, n) { var on = n === i; a.setAttribute('aria-selected', on ? 'true' : 'false'); a.tabIndex = on ? 0 : -1; });
    painel.setAttribute('aria-labelledby', 'aba-' + i);
    textos.forEach(function (t, n) { t.hidden = n !== i; });
    if (temGsap && !rm) gsap.fromTo(textos[i], { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.5, ease: 'expo.out', overwrite: true });
    btCurv.dataset.wa = 'Olá! Vim pelo site do Studio Oyó e quero agendar um horário. Meu cabelo é ' + abas[i].dataset.nome + '.';
    ligarWa(btCurv);
  }
  function escolher(i, focar) {
    if (focar) abas[i].focus({ preventScroll: true });
    // no computador a cena é guiada pela rolagem: escolher uma aba leva a página até o ponto dela
    if (cenaRolada) {
      var y = cenaRolada.start + (cenaRolada.end - cenaRolada.start) * [0.02, 0.5, 0.98][i];
      if (lenis) lenis.scrollTo(y, { duration: 1.2 }); else window.scrollTo({ top: y, behavior: 'smooth' });
      return;
    }
    marcar(i);
    var k = +abas[i].dataset.k;
    if (temGsap && !rm) gsap.to(OYO, { k: k, duration: 1.5, ease: 'power3.inOut', overwrite: true }); else OYO.k = k;
    dispatchEvent(new CustomEvent('oyo:k'));
  }
  abas.forEach(function (a, i) {
    a.addEventListener('click', function () { escolher(i); });
    a.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
      e.preventDefault(); escolher((i + d + abas.length) % abas.length, true);
    });
  });

  /* ---------- mapa: só mexe depois do toque, para não prender a rolagem ---------- */
  var mapa = $('#mapa'), mexer = $('#mexerMapa');
  if (matchMedia('(pointer: fine)').matches) mexer.textContent = 'Clique para mexer no mapa';
  mexer.addEventListener('click', function () { mapa.classList.add('solto'); });

  /* ---------- fotos que abrem em círculo ---------- */
  $$('.eq__fotos').forEach(function (ul) { $$('.ft', ul).forEach(function (f, i) { f.style.setProperty('--d', i); }); });
  if ('IntersectionObserver' in window && !rm) {
    var obsFt = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('viu'); obsFt.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    $$('.ft').forEach(function (f) { obsFt.observe(f); });
  } else { $$('.ft').forEach(function (f) { f.classList.add('viu'); }); }

  if (!temGsap) return;

  /* ---------- entradas ---------- */
  if (!rm) {
    ScrollTrigger.batch('.rv', {
      start: 'top 90%', once: true,
      onEnter: function (els) { gsap.to(els, { opacity: 1, y: 0, duration: 0.9, ease: 'expo.out', stagger: 0.07, overwrite: 'auto' }); }
    });
    // títulos: cada linha sobe de dentro da sua máscara
    var montarTitulos = function () {
      if (!window.SplitText) return;
      $$('.tit, .fim__h').forEach(function (h) {
        if (h.closest('.av')) return; // avaliações: sem efeito de rolagem
        var sp = new SplitText(h, { type: 'lines', linesClass: 'linha-i' });
        sp.lines.forEach(function (l) { var m = document.createElement('div'); m.className = 'linha-m'; l.parentNode.insertBefore(m, l); m.appendChild(l); });
        gsap.from(sp.lines, { yPercent: 105, duration: 1.1, ease: 'expo.out', stagger: 0.09, scrollTrigger: { trigger: h, start: 'top 88%', once: true } });
      });
    };
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(montarTitulos);

    // paralaxe: completo no computador, reduzido no celular
    var mm = gsap.matchMedia();
    mm.add({ d: '(min-width: 901px)', m: '(max-width: 900px)' }, function (ctx) {
      // no celular o paralaxe das fotos é do próprio navegador (CSS, em estilo.css): não trava com a rolagem do dedo
      if (ctx.conditions.d) {
        $$('.px').forEach(function (p) {
          gsap.fromTo(p, { yPercent: -6.5 }, { yPercent: 6.5, ease: 'none', scrollTrigger: { trigger: p.parentNode, start: 'top bottom', end: 'bottom top', scrub: true } });
        });
        // luzes do fundo em velocidades diferentes da página
        gsap.to('.fundo__luz--a', { yPercent: 34, xPercent: -10, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true } });
        gsap.to('.fundo__luz--b', { yPercent: -46, xPercent: 26, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true } });
        // o texto do topo fica para trás e apaga enquanto as fotos seguem
        gsap.to('.inicio__centro', { y: 70, opacity: 0.15, ease: 'none', scrollTrigger: { trigger: '.inicio', start: 'top top', end: 'bottom top', scrub: true } });
        gsap.fromTo('.fim__in', { y: 36 }, { y: 0, ease: 'none', scrollTrigger: { trigger: '.fim', start: 'top bottom', end: 'center center', scrub: true } });
        if (matchMedia('(pointer: fine)').matches) {
          var fa = gsap.quickTo('.inicio__foto--a', 'x', { duration: 1, ease: 'power3.out' }), fb = gsap.quickTo('.inicio__foto--b', 'x', { duration: 1, ease: 'power3.out' });
          var comMouse = function (e) { var nx = e.clientX / innerWidth * 2 - 1; fa(nx * -14); fb(nx * 14); };
          $('.inicio').addEventListener('pointermove', comMouse, { passive: true });
        }
        // as duas fotos do topo sobem juntas, alinhadas
        gsap.to('.inicio__foto', { y: -40, ease: 'none', scrollTrigger: { trigger: '.inicio', start: 'top top', end: 'bottom top', scrub: true } });
      }
    });

    // computador: a seção das curvaturas segura na tela e o fio muda com a rolagem
    mm.add('(min-width: 901px) and (min-height: 540px)', function () {
      var passo = function (p, a, b) { var t = Math.min(1, Math.max(0, (p - a) / (b - a))); return t * t * (3 - 2 * t); };
      // A cena presa tem de caber INTEIRA (do título ao botão) em qualquer janela. Antes de cada medida da rolagem,
      // procura o maior --e (ver estilo.css) com que o conjunto cabe na altura livre, com folga em cima e embaixo.
      var secao = $('#curvaturas'), FOLGA = 16;
      var topoDe = function (el) { var s = 0; while (el) { s += el.offsetTop; el = el.offsetParent; } return s; };
      var altCena = function () { var cena = $('#curvCena'); return topoDe(cena) + cena.offsetHeight - topoDe($('#curvaturas .tit')); };
      var caber = function () {
        var livre = innerHeight - topo.offsetHeight - 2 * FOLGA;
        secao.style.setProperty('--e', '1');
        if (altCena() <= livre) return;
        var a = 0.45, b = 1;
        for (var n = 0; n < 8; n++) { var m = (a + b) / 2; secao.style.setProperty('--e', m.toFixed(3)); if (altCena() <= livre) a = m; else b = m; }
        secao.style.setProperty('--e', a.toFixed(3));
      };
      caber();
      ScrollTrigger.addEventListener('refreshInit', caber);
      cenaRolada = ScrollTrigger.create({
        trigger: '#curvCena', pin: '#curvaturas', anticipatePin: 1, refreshPriority: 1, invalidateOnRefresh: true,
        // título, abas, fio e texto centrados na área livre abaixo do menu (caber() já garantiu que cabem)
        start: function () {
          var yT = topoDe($('#curvaturas .tit')), livre = innerHeight - topo.offsetHeight, tudo = altCena();
          return Math.round(yT - topo.offsetHeight - (livre - tudo) / 2);
        },
        end: '+=130%',
        onUpdate: function (self) {
          gsap.killTweensOf(OYO, 'k');
          // na ordem das abas: onda (0) -> mola (2) -> cacho (1)
          var p = self.progress;
          OYO.k = 2 * passo(p, 0.08, 0.44) - passo(p, 0.56, 0.92);
          var i = p < 0.26 ? 0 : p < 0.74 ? 1 : 2; if (i !== atual) marcar(i);
        }
      });
      return function () { cenaRolada = null; ScrollTrigger.removeEventListener('refreshInit', caber); secao.style.removeProperty('--e'); };
    });

    // depois das curvaturas o fundo relaxa aos poucos (fundo.js lê este ponto)
    var marcarFim = function () { var s = $('#curvaturas'); OYO.cenaFim = cenaRolada ? cenaRolada.end : s.offsetTop + s.offsetHeight - innerHeight * 0.4; };
    ScrollTrigger.addEventListener('refresh', marcarFim); marcarFim();
  }

  /* ---------- abertura: a luz passa e acende a placa da logo ---------- */
  var abertura = $('#abertura'), placa = $('#aberturaPlaca');
  var entrada = function (rapida) {
    if (rm) return;
    gsap.from('.inicio__h, .inicio__p, .inicio__bts, .inicio__provas', { opacity: 0, y: 16, duration: rapida ? 0.7 : 1, ease: 'expo.out', stagger: 0.08, clearProps: 'opacity,transform' });
    gsap.from('.inicio__foto', { opacity: 0, duration: 1.2, ease: 'power2.out', stagger: 0.12, clearProps: 'opacity' });
  };
  if (!raiz.classList.contains('abrindo')) { entrada(true); }
  else {
    window.__introOK = true;
    if (lenis) lenis.stop();
    window.scrollTo(0, 0);
    var acabou = false, tl = null, querPular = false;
    var fim = function () {
      if (acabou) return; acabou = true;
      raiz.classList.remove('abrindo', 'pousou'); abertura.style.display = 'none';
      try { sessionStorage.setItem('oyoAbertura', '1'); } catch (e) {}
      if (lenis) lenis.start(); ScrollTrigger.refresh();
    };
    var pular = function (ev) {
      if (acabou) return;
      if (ev && ev.pointerType && ev.pointerType !== 'mouse') {
        var engole = function (c) { c.stopPropagation(); c.preventDefault(); };
        document.addEventListener('click', engole, true); setTimeout(function () { document.removeEventListener('click', engole, true); }, 700);
      }
      if (tl) { tl.progress(1); } else { querPular = true; fim(); entrada(true); }
    };
    abertura.addEventListener('pointerdown', pular, { once: true });
    addEventListener('wheel', pular, { once: true, passive: true });
    addEventListener('keydown', pular, { once: true });

    var tocar = function () {
      if (acabou || querPular || tl) return;
      var a = placa.getBoundingClientRect(), b = logoTopo.getBoundingClientRect();
      tl = gsap.timeline({ onComplete: fim });
      tl.to(placa, { '--lx': '54%', '--lr': '34%', duration: 1.15, ease: 'power2.inOut' }, 0.15)
        .to(placa, { '--lx': '50%', '--lr': '240%', duration: 0.6, ease: 'power2.out' })
        .addLabel('voa', '+=0.2')
        .to(placa, { x: b.left - a.left, y: b.top - a.top, scale: b.width / a.width, duration: 0.95, ease: 'expo.inOut' }, 'voa')
        // a logo voa sobre o fundo fechado e pousa em cima da logo do topo, que já está lá embaixo (mesma imagem,
        // mesma madeira em volta, mesmo tom de fundo). Só então a abertura inteira se desfaz: em volta da logo
        // nada muda de tom, e o resto da página aparece ao redor.
        .add(function () { raiz.classList.add('pousou'); entrada(false); }, 'voa+=0.7')
        .to(abertura, { opacity: 0, duration: 0.75, ease: 'power2.inOut' }, 'voa+=0.7');
      SITE.intro = tl;
    };
    var img = $('#aberturaLogo');
    if (img.complete) tocar(); else { img.addEventListener('load', tocar); img.addEventListener('error', function () { fim(); entrada(true); }); }
    setTimeout(function () { if (!tl) { fim(); entrada(true); } }, 2500);
  }

  ScrollTrigger.sort(); ScrollTrigger.refresh();
  addEventListener('load', function () {
    ScrollTrigger.sort(); ScrollTrigger.refresh();
    if (location.hash.length > 1 && document.getElementById(location.hash.slice(1))) irPara(location.hash.slice(1));
  });
})();
