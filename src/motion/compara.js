// Antes e depois: um controle nativo por cima das fotos, então dedo, mouse e setas do teclado funcionam igual.
export function compara() {
  document.querySelectorAll('[data-compara]').forEach((el) => {
    const input = el.querySelector('input');
    input.addEventListener('input', () => el.style.setProperty('--p', `${input.value}%`));
  });
}
