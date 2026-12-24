# Site da Dra. Yasmim Oliveira

Base: template Tona (ProfitizeBuild), licença para projetos próprios e de clientes.

- Rodar: `npm install` e `npm run dev`
- Gerar a versão final: `npm run build` (sai em `dist/`)
- Publicar: cada push na branch `main` pode publicar pela Vercel (Vite, saída `dist`)
- Textos: `src/sections/`. WhatsApp: `src/config.js`. Cores: `src/styles/tokens.css`

Antes de publicar: preencher os dois campos [preencher] em `public/privacidade.html` e gerar de novo.
Se o endereço do site mudar, troque o domínio em `index.html`, `public/robots.txt` e `public/sitemap.xml`.
