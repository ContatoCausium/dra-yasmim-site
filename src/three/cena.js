// O dente que conta os quatro cuidados. Tudo sai de um número só, o avanço da rolagem (0 a 4), então ir e voltar
// dá sempre o mesmo quadro: 0 limpar, 1 restaurar, 2 clarear, 3 extrair (exame: vira pontos e volta).
// A coroa, a lâmina, a escala de cor e o corte em pontos vêm da template Alvio; a raiz, o tártaro e a cárie são daqui.
import * as THREE from 'three';
import { criaAmbiente } from './ambiente.js';
import { geometriaDenteReal } from './dente.js';
import { materiais, geometriasEscala, ESCALA, nuvem, CORTE, COBALTO } from './pecas.js';
import { suave, lerp, clamp, respira } from './malha.js';

const faixa = (a, b, c, d, v) => suave(a, b, v) * (1 - suave(c, d, v));

function raizDoDente(mat) {
  const g = new THREE.Group();
  const tronco = new THREE.LatheGeometry([[0, -1.6], [1.6, -1.5], [2.7, -0.7], [3.25, 0.5], [3.5, 1.6], [3.62, 2.35], [3.6, 2.75]].map(([r, y]) => new THREE.Vector2(r, y)), 72);
  g.add(new THREE.Mesh(tronco, mat));
  for (const lado of [-1, 1]) {
    const curva = new THREE.CatmullRomCurve3([[1.35, 1.2], [1.95, -1.6], [2.45, -4.6], [2.3, -7.4], [1.7, -9.4]].map(([x, y]) => new THREE.Vector3(x * lado, y, 0)));
    const N = 48, M = 28, pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, c = curva.getPoint(t);
      const r = 1.95 * Math.pow(1 - t, 0.62) * (1 - 0.18 * t) + 0.02;
      for (let j = 0; j < M; j++) { const a = (j / M) * Math.PI * 2; pos.push(c.x + Math.cos(a) * r * 0.86, c.y, Math.sin(a) * r * 1.3); }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + ((j + 1) % M); idx.push(a, b, a + M, b, b + M, a + M); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, mat));
  }
  return g;
}

/** pontos sorteados por igual na superfície (os vértices da raiz são poucos e formariam listras) */
function salpica(geo, total) {
  const p = geo.attributes.position, ix = geo.index, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), areas = [], pts = [];
  const le = (k) => { a.fromBufferAttribute(p, ix.getX(k)); b.fromBufferAttribute(p, ix.getX(k + 1)).sub(a); c.fromBufferAttribute(p, ix.getX(k + 2)).sub(a); };
  let soma = 0, sem = 5; const rnd = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; }, u = new THREE.Vector3();
  for (let k = 0; k < ix.count; k += 3) { le(k); soma += u.crossVectors(b, c).length(); areas.push(soma); }
  let t = 0;
  for (let i = 0; i < total; i++) {
    const alvo = ((i + rnd()) / total) * soma; while (areas[t] < alvo && t < areas.length - 1) t++;
    le(t * 3); let r = rnd(), s = rnd(); if (r + s > 1) { r = 1 - r; s = 1 - s; }
    u.copy(a).addScaledVector(b, r).addScaledVector(c, s); pts.push(u.x, u.y, u.z);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
}

export async function criaCena(canvas) {
  const leve = innerWidth < 900;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, leve ? 2 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  await respira();
  const cena = new THREE.Scene();
  cena.environment = criaAmbiente(renderer);
  cena.environmentIntensity = 0.82;
  await respira();
  const luz = new THREE.DirectionalLight('#fffaf2', 1.5); luz.position.set(-8, 14, 16); cena.add(luz);
  const cam = new THREE.PerspectiveCamera(26, 1, 1, 200);

  const mat = materiais();
  const dente = new THREE.Group(); cena.add(dente);
  const gCoroa = await geometriaDenteReal(leve ? { nTheta: 170, nPerfil: 150 } : { nTheta: 230, nPerfil: 190 });
  const matRaiz = mat.titanio.clone();
  matRaiz.onBeforeCompile = mat.titanio.onBeforeCompile; matRaiz.customProgramCacheKey = () => 'raiz';
  matRaiz.setValues({ color: '#e9dcc4', metalness: 0, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const raiz = raizDoDente(matRaiz);
  const coroa = new THREE.Mesh(gCoroa, mat.ceramica);
  mat.pontos.size = leve ? 2.4 : 2;
  dente.add(coroa, raiz, nuvem([gCoroa], leve ? 4 : 3, mat.pontos, (x, y, z) => Math.hypot(x, z) < 3.4 && y < 6.5), // sem a cavidade de dentro
    ...raiz.children.map((m, i) => nuvem([salpica(m.geometry, (i ? 1500 : 1100) * (leve ? 0.7 : 1))], 1, mat.pontos, (x, y) => i > 0 && y > -0.6)));

  await respira();

  // tártaro: crostas pequenas no colo do dente, coladas na superfície
  const pos = gCoroa.attributes.position, nor = gCoroa.attributes.normal, cand = [];
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), r = Math.hypot(pos.getX(i), pos.getZ(i)); if (y > 2.7 && y < 4.7 && r > 3.6) cand.push(i); }
  let sem = 11; const rnd = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };
  const N = 170;
  const tartaro = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ color: '#c7ab72', roughness: 0.85 }), N);
  const graos = Array.from({ length: N }, () => {
    const i = cand[Math.floor(rnd() * cand.length)], n = new THREE.Vector3().fromBufferAttribute(nor, i);
    return { p: new THREE.Vector3().fromBufferAttribute(pos, i), q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n), s: 0.16 + rnd() * 0.34, k: rnd() };
  });
  dente.add(tartaro);

  // cárie: a mancha escura na face da frente, coberta depois pela resina
  const alvo = new THREE.Vector3(0.4, 6.6, 9);
  let perto = 0, dm = 1e9;
  for (let i = 0; i < pos.count; i++) { const d = Math.hypot(pos.getX(i) - alvo.x, pos.getY(i) - alvo.y) + (pos.getZ(i) < 3 ? 99 : 0); if (d < dm) { dm = d; perto = i; } }
  const carie = new THREE.Group();
  const escuro = new THREE.MeshStandardMaterial({ color: '#4a3524', roughness: 0.95 });
  [[0, 0, 1.05], [0.75, 0.35, 0.62], [-0.7, -0.3, 0.7], [0.2, -0.75, 0.6]].forEach(([x, y, r]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), escuro); m.position.set(x, y, 0); m.scale.z = 0.16; carie.add(m); });
  carie.position.fromBufferAttribute(pos, perto);
  carie.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3().fromBufferAttribute(nor, perto));
  dente.add(carie);
  // a resina: a mesma forma da cavidade, um pouco maior; chega branca e some na cor do dente
  const matResina = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true });
  const resina = carie.clone(); resina.children.forEach((m) => { m.material = matResina; }); dente.add(resina);
  const casa = carie.position.clone(), saida = new THREE.Vector3().fromBufferAttribute(nor, perto), corResina = new THREE.Color('#f7f1e2');

  await respira();

  // escala de cor: em leque, atrás
  const escala = new THREE.Group(); cena.add(escala);
  const { corpo } = geometriasEscala();
  const placas = ESCALA.map(([, cor]) => { const m = new THREE.Mesh(corpo, new THREE.MeshStandardMaterial({ color: cor, roughness: 0.25, transparent: true })); escala.add(m); return m; });

  // o anel que passa: limpa no primeiro momento e escaneia no último
  const anel = new THREE.Mesh(new THREE.TorusGeometry(7.4, 0.07, 12, 140), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true }));
  anel.rotation.x = Math.PI / 2; cena.add(anel);

  const corVelha = new THREE.Color('#e8d3a4'), corMedia = new THREE.Color('#f3e6cb'), corNova = new THREE.Color('#ffffff'), corRaiz = new THREE.Color('#e9dcc4'), corRaizNova = new THREE.Color('#f3ede2');
  const mm = new THREE.Matrix4(), esc = new THREE.Vector3();
  const giro = [[0, -0.75], [0.9, 0.25], [1.25, 0.02], [1.85, 0.02], [2.5, 0.5], [3.2, 0.9], [4, 1.9]];
  const chave = (v) => { for (let i = 1; i < giro.length; i++) if (v <= giro[i][0]) return lerp(giro[i - 1][1], giro[i][1], suave(giro[i - 1][0], giro[i][0], v)); return giro.at(-1)[1]; };
  let L = 0, H = 0, cheio = false; // cheio: o quadro ocupa a tela toda (computador); no celular deitado é só a metade direita

  function mede() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (w === L && h === H)) return;
    L = w; H = h; renderer.setSize(w, h, false);
    cheio = innerWidth >= 900 && w > innerWidth * 0.8;
    cam.aspect = w / h; cam.position.set(0, 3, cheio ? Math.max(60, 47 / cam.aspect) : Math.max(52, 41 / cam.aspect)); cam.lookAt(0, 0.6, 0);
    // no computador o quadro ocupa a tela toda e o dente mora à direita do texto
    if (cheio) cam.setViewOffset(w, h, -w * 0.17, 0, w, h); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }

  function desenha(v, tempo = 0, mx = 0, my = 0) {
    mede();
    dente.rotation.set(0.27 + my * 0.12, chave(v) + mx * 0.3 + Math.sin(tempo * 0.5) * 0.05, 0);
    dente.position.y = Math.sin(tempo * 0.8) * 0.12;

    // limpar
    const sobe = suave(0.22, 0.8, v);
    const yAnel1 = lerp(1.4, 11, sobe);
    graos.forEach((g, i) => { const k = g.s * (1 - suave(-0.2, 0.7, lerp(-2, 6, sobe) - (g.p.y - 2.7) - g.k * 0.8)); esc.set(k * 1.25, k, k * 0.55); mm.compose(g.p, g.q, esc); tartaro.setMatrixAt(i, mm); });
    tartaro.instanceMatrix.needsUpdate = true; tartaro.visible = v < 0.9;

    // restaurar
    const c = suave(0.98, 1.2, v) * (1 - suave(1.66, 1.72, v));
    carie.visible = c > 0.001; carie.scale.setScalar(Math.max(0.001, c));
    const chega = suave(1.36, 1.66, v), some = suave(1.8, 1.98, v);
    resina.visible = v > 1.3 && v < 1.99;
    resina.position.copy(casa).addScaledVector(saida, (1 - chega) * 6); resina.scale.set(1.14, 1.14, 1.5).multiplyScalar(lerp(1.15, 1, chega));
    matResina.color.set('#ffffff').lerp(corResina, chega); matResina.opacity = suave(1.3, 1.42, v) * (1 - some);

    // clarear
    const branco = suave(2.3, 2.78, v);
    mat.ceramica.color.copy(corVelha).lerp(corMedia, sobe * 0.7).lerp(corNova, branco);
    matRaiz.color.copy(corRaiz).lerp(corRaizNova, branco);
    const abre = suave(2.02, 2.3, v) * (1 - suave(2.86, 3.02, v));
    escala.visible = abre > 0.001;
    const raioE = (!cheio ? 9.5 : cam.aspect > 1.55 ? 13 : 10.5);
    placas.forEach((p, i) => {
      const u = i / (placas.length - 1) - 0.5, a = u * 2.35 * abre;
      const na = clamp(1 - Math.abs(branco * (placas.length - 1) - i), 0, 1);
      p.position.set(Math.sin(a) * raioE, (cheio ? -9.5 : -2.5) + Math.cos(a) * raioE * 0.78 + na * 0.9, -8);
      p.rotation.z = -a; p.scale.setScalar((cheio ? 1 : 0.72) * (0.7 + na * 0.16) * (0.6 + 0.4 * abre)); p.material.opacity = abre;
    });

    // extrair: o exame. A luz desce e mostra o dente em pontos por um instante; sobe e ele volta inteiro, branco
    const corte = lerp(13, -11.5, suave(3.12, 3.42, v) * (1 - suave(3.52, 3.82, v)));
    const exame = v > 3.08 && v < 3.86;
    CORTE.ligado.value = exame ? 1 : 0; CORTE.y.value = corte;
    dente.children.forEach((o) => { if (o.isPoints) o.visible = exame; });

    const f1 = faixa(0.12, 0.24, 0.78, 0.86, v), f2 = faixa(3.08, 3.16, 3.78, 3.85, v);
    anel.visible = f1 + f2 > 0.01; anel.position.y = f1 > 0 ? yAnel1 : corte; anel.material.opacity = f1 > 0 ? f1 : f2 * suave(-11, -8.5, corte); anel.material.color.copy(f1 > 0 ? corNova : COBALTO);
    renderer.render(cena, cam);
  }
  // tudo o que aparece ao longo da seção já sai compilado, sem travar a página no primeiro quadro de cada cuidado
  mede();
  const escondidos = []; cena.traverse((o) => { if (!o.visible) { escondidos.push(o); o.visible = true; } });
  await renderer.compileAsync(cena, cam).catch(() => {});
  escondidos.forEach((o) => { o.visible = false; });
  await respira();
  return { desenha, mede };
}
