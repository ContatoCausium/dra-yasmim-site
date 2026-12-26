// Hero. A abertura é CSS puro (hero.css), para não depender deste arquivo. Aqui: o nome afunda um pouco quando a
// página desce e, com mouse, as letras e a foto se deslocam em profundidades diferentes.
import { gsap, ScrollTrigger, REDUZIDO } from './ease.js';
import { rolando } from './rolando.js';


export function hero() {
  const el = document.querySelector('.hero');
  if (!el) return { entra() {} };
  const foto = el.querySelector('.hero__foto');
  let aberto = false;

  function entra() {
    // a abertura é CSS (hero.css); aqui só se garante a foto que já estava no cache e se libera o mouse no fim
    if (foto.complete) el.classList.add('foto-ok');
    foto.addEventListener('error', () => el.classList.add('foto-ok'), { once: true });
    setTimeout(() => { aberto = true; }, REDUZIDO ? 0 : 1500);
  }

  // o nome afunda atrás dela enquanto o hero sai (só as letras andam: a foto fica parada)
  if (!REDUZIDO) {
    const afunda = gsap.quickSetter(el, '--afunda');
    ScrollTrigger.create({
      trigger: el,
      start: 'top top',
      end: 'bottom top',
      onUpdate: (st) => afunda(st.progress.toFixed(4)),
    });
  }

  // com mouse: as letras fogem um pouco do cursor e a foto o acompanha de leve, com embalo
  if (!REDUZIDO && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let ax = 0, ay = 0, x = 0, y = 0, vivo = false;
    const px = gsap.quickSetter(el, '--px'), py = gsap.quickSetter(el, '--py');
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || rolando.on) return;
      const r = el.getBoundingClientRect();
      ax = (e.clientX - r.left) / r.width - 0.5;
      ay = (e.clientY - r.top) / r.height - 0.5;
      vivo = true;
    }, { passive: true });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { ax = 0; ay = 0; } });
    gsap.ticker.add(() => {
      if (!aberto || !vivo) return;
      x += (ax - x) * 0.07;
      y += (ay - y) * 0.07;
      if (Math.abs(ax - x) < 0.0005 && Math.abs(ay - y) < 0.0005 && ax === 0 && ay === 0) vivo = false;
      px(x.toFixed(4));
      py(y.toFixed(4));
    });
  }

  return { entra };
}
