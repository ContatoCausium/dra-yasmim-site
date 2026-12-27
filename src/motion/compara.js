// Antes e depois: começa parado no "antes" e a rolagem leva o fio sozinha até o "depois" (e de volta, subindo). Se a
// pessoa pega o controle, ele passa a ser dela. O controle é nativo: dedo, mouse e setas do teclado funcionam igual.
import { REDUZIDO, limita, mistura } from './ease.js';

const INICIO = 92, FIM = 8; // % da foto coberta pelo "antes": a bolinha do fio cabe inteira, até no celular

export function compara() {
  document.querySelectorAll('[data-compara]').forEach((el) => {
    const input = el.querySelector('input');
    const poe = (p) => {
      el.style.setProperty('--p', `${p.toFixed(2)}%`);
      el.classList.toggle('so-antes', p > 82); el.classList.toggle('so-depois', p < 18);
    };
    let manual = REDUZIDO, visivel = false, p = INICIO;
    input.addEventListener('input', () => { manual = true; poe(+input.value); });
    if (REDUZIDO) return;

    // anda enquanto o meio da foto sobe de 72% para 40% da altura da tela
    const alvo = () => { const r = el.getBoundingClientRect(); return mistura(INICIO, FIM, limita((0.72 - (r.top + r.height / 2) / innerHeight) / 0.32)); };
    const quadro = () => {
      if (!visivel || manual) return;
      const a = alvo();
      if (Math.abs(a - p) > 0.05) { p += (a - p) * 0.12; poe(p); input.value = Math.round(p); }
      requestAnimationFrame(quadro);
    };
    poe(p); input.value = p;
    new IntersectionObserver((e) => { const v = e.at(-1).isIntersecting; if (v && !visivel) { visivel = true; requestAnimationFrame(quadro); } visivel = v; }).observe(el);
  });
}
