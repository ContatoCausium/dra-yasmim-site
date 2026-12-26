import { defineConfig } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Uma seção por arquivo: <!-- @secao hero --> no index.html vira o conteúdo de src/sections/hero.html
// (vale dentro das próprias seções).
const MARCA = /<!--\s*@secao\s+([\w-]+)\s*-->/g;
const inclui = (html) =>
  html.replace(MARCA, (_, nome) => inclui(readFileSync(resolve(import.meta.dirname, `src/sections/${nome}.html`), 'utf8')));
const secoes = () => ({
  name: 'secoes',
  transformIndexHtml: { order: 'pre', handler: inclui },
  handleHotUpdate({ file, server }) {
    if (file.includes('/src/sections/') && file.endsWith('.html')) server.ws.send({ type: 'full-reload' });
  },
});

// A folha de estilo vai dentro da página: a primeira pintura não espera um segundo arquivo.
const estiloEmbutido = () => ({
  name: 'estilo-embutido',
  apply: 'build',
  closeBundle() {
    const pagina = resolve(import.meta.dirname, 'dist/index.html');
    let html = readFileSync(pagina, 'utf8');
    html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+\.css)"[^>]*>/g, (_, arq) => {
      const css = readFileSync(resolve(import.meta.dirname, 'dist', arq), 'utf8')
        .replace(/url\((["']?)\.\.\/img\//g, 'url($1./img/')
        .replace(/url\((["']?)(?:\.\/)?(roboto[^)"']+)/g, 'url($1./assets/$2');
      return `<style>${css.replace(/<\/style/gi, '<\\/style')}</style>`;
    });
    writeFileSync(pagina, html);
  },
});

export default defineConfig({
  plugins: [secoes(), estiloEmbutido()],
  // base relativa: o dist/ abre em qualquer pasta da hospedagem, não só na raiz do domínio
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 0 },
});
