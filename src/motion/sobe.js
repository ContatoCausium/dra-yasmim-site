// Ela sobe no fecho junto com a rolagem, e a luz atrás dela acende: começa quando a cena aponta no pé da tela e termina
// quando ela ocupa a tela. Sem JS ou com menos movimento, já está tudo no lugar.
import { REDUZIDO, limita } from './ease.js';

export function sobe() {
  const el = document.querySelector('[data-sobe]');
  if (!el || REDUZIDO) return;
  const base = el.parentElement;
  let v = 0, visivel = false;
  const quadro = () => {
    if (!visivel) return;
    // começa quando a cabeça dela entra na tela e termina quando chega a 45% da altura
    const alto = base.getBoundingClientRect().bottom - el.offsetHeight;
    const a = limita((innerHeight * 1.02 - alto) / (innerHeight * 0.57));
    if (Math.abs(a - v) > 0.0005) { v += (a - v) * 0.12; el.style.setProperty('--sobe', v.toFixed(4)); }
    requestAnimationFrame(quadro);
  };
  el.style.setProperty('--sobe', 0);
  new IntersectionObserver((e) => { const j = e.at(-1).isIntersecting; if (j && !visivel) { visivel = true; requestAnimationFrame(quadro); } visivel = j; }).observe(base);
}
