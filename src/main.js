// Site da Dra. Yasmim: monta a rolagem, a abertura do hero, as entradas por marco, o topo e as interações de cada seção.
// Não há tela de carregamento: a primeira pintura já é o hero, com a névoa da foto, e a abertura é o foco chegando.
import { gsap, ScrollTrigger } from './motion/ease.js';
import { criarRolagem } from './motion/rolagem.js';
import { palavras } from './motion/palavras.js';
import { revelacoes } from './motion/revela.js';
import { vidros } from './motion/vidro.js';
import { hero } from './motion/hero.js';
import { topo } from './motion/topo.js';
import { cuidados } from './motion/cuidados.js';
import { desliza } from './motion/desliza.js';
import { duvidas } from './motion/duvidas.js';
import { compara } from './motion/compara.js';
import { sobe } from './motion/sobe.js';
import { zap } from './motion/zap.js';
import { interacoes } from './motion/interacoes.js';
import './motion/rolando.js';

const html = document.documentElement;
window.__tonaViva = true;

// sem transição no primeiro quadro (a trava sai depois de dois quadros)
requestAnimationFrame(() => requestAnimationFrame(() => html.classList.add('assentou')));

// entre uma etapa e outra a vez volta para o navegador: ligar a página nunca segura um toque
const respira = () => (globalThis.scheduler?.yield ? scheduler.yield() : new Promise((ok) => setTimeout(ok)));

async function iniciar() {
  history.scrollRestoration = 'manual';
  const lenis = criarRolagem();
  topo();
  hero().entra();
  zap();
  interacoes();
  await respira();
  palavras();
  await respira();
  cuidados();
  await respira();
  duvidas();
  compara();
  sobe();
  await respira();
  const d = desliza();
  await respira();
  vidros(document);
  revelacoes(document);

  let largura = innerWidth;
  const remede = () => { lenis?.resize(); ScrollTrigger.refresh(); d.mede(); };
  let tempo = 0;
  addEventListener('resize', () => {
    if (innerWidth === largura) return; // a barra do navegador do celular subindo e descendo não remede nada
    largura = innerWidth;
    clearTimeout(tempo);
    tempo = setTimeout(remede, 120);
  });
  document.fonts.ready.then(remede);
  addEventListener('load', remede, { once: true });
  // a sanfona de dúvidas e as fotos que chegam mudam a altura da página
  if ('ResizeObserver' in window) {
    let alt = document.body.offsetHeight;
    new ResizeObserver(() => { const a = document.body.offsetHeight; if (Math.abs(a - alt) > 2) { alt = a; clearTimeout(tempo); tempo = setTimeout(remede, 120); } }).observe(document.body);
  }
}

iniciar();
