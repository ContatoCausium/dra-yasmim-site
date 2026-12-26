// Os quatro cuidados: a seção fica presa e a rolagem conduz o dente (src/three/cena.js), a palavra translúcida do
// fundo e o texto da vez. O 3D só baixa quando a pessoa começa a usar a página e a seção está perto: a abertura não
// paga por ele. Ele é montado em fatias curtas, para a rolagem não engasgar.
import { REDUZIDO, limita } from './ease.js';
import { irPara } from './rolagem.js';

export function cuidados() {
  const sec = document.querySelector('.cuidados');
  if (!sec) return;
  const passos = [...sec.querySelectorAll('.cuidado')], nomes = [...sec.querySelectorAll('.cuidados__palavra span')], abas = [...sec.querySelectorAll('.cuidados__trilho button')];
  const canvas = sec.querySelector('canvas'), n = passos.length;
  let cena = null, pedido = false, v = 0, visivel = false, atual = -1, mx = 0, my = 0, ax = 0, ay = 0;
  sec.classList.add('is-vivo');

  const alvo = () => { const r = sec.getBoundingClientRect(); return limita(-r.top / (r.height - innerHeight)) * n; };
  function marca(i) {
    if (i === atual) return; atual = i;
    [passos, nomes, abas].forEach((g) => g.forEach((e, k) => { e.classList.toggle('is-ativo', k === i); e.classList.toggle('is-antes', k < i); }));
    passos.forEach((e, k) => e.toggleAttribute('inert', k !== i));
    abas.forEach((e, k) => (k === i ? e.setAttribute('aria-current', 'step') : e.removeAttribute('aria-current')));
  }
  abas.forEach((b, i) => b.addEventListener('click', () => { const r = sec.getBoundingClientRect(); irPara(r.top + scrollY + ((i + 0.5) / n) * (r.height - innerHeight)); }));

  function carrega() {
    if (pedido) return; pedido = true;
    import('../three/cena.js').then(({ criaCena }) => criaCena(canvas)).then((c) => { cena = c; sec.classList.add('tem-3d'); }).catch(() => sec.classList.add('sem-3d'));
  }
  const vigia = () => { sinais.forEach((s) => removeEventListener(s, vigia)); new IntersectionObserver((e) => { if (e.at(-1).isIntersecting) carrega(); }, { rootMargin: '160% 0px' }).observe(sec); };
  const sinais = ['scroll', 'pointermove', 'pointerdown', 'touchstart', 'wheel', 'keydown'];
  sinais.forEach((s) => addEventListener(s, vigia, { passive: true }));
  new IntersectionObserver((e) => { visivel = e[0].isIntersecting; if (visivel) requestAnimationFrame(quadro); }).observe(sec);
  sec.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { ax = e.clientX / innerWidth - 0.5; ay = e.clientY / innerHeight - 0.5; } }, { passive: true });

  let rodando = false;
  function quadro(t) {
    if (!visivel) { rodando = false; return; }
    if (rodando === t) return; rodando = t;
    const a = alvo();
    v += (a - v) * (REDUZIDO ? 1 : Math.abs(a - v) > 1.2 ? 0.35 : 0.14);
    mx += (ax - mx) * 0.06; my += (ay - my) * 0.06;
    marca(Math.min(n - 1, Math.floor(a)));
    sec.style.setProperty('--avanco', (a / n).toFixed(4));
    cena?.desenha(v, REDUZIDO ? 0 : t / 1000, mx, my);
    requestAnimationFrame(quadro);
  }
  marca(0);
}
