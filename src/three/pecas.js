// O implante modelado por código, em milímetros, com o eixo em y e a plataforma do implante em y = 0:
// coroa de cerâmica (um molar), pilar (anel anodizado + colar polido + cone que entra na coroa) e o corpo de titânio
// rosqueado. Cada peça é um grupo próprio, para a vista explodida separar uma da outra.
// E as peças das outras demonstrações, todas feitas da mesma coroa: a lente (lâmina fina na frente do dente), o
// alinhador (casca transparente por cima), a escala de cor (plaquinhas em volta) e a nuvem de pontos do escaneamento.
import * as THREE from 'three';
import { DOIS_PI, clamp, suave, lerp, distAng, indices, superficie, perfilLiso, afasta } from './malha.js';
import { CTRL_REAL, pontoReal, geometriaDenteReal, PARAMS_ESMALTE, shaderEsmalte } from './dente.js';

// medidas principais (mm)
export const MEDIDAS = {
  margem: 2.4, // onde a coroa assenta no pilar
  apice: -13, // ponta do implante
  rImplante: 3.1,
};

// o corte do escaneamento (y no mundo) e se ele está ligado: compartilhado por todos os materiais
export const CORTE = { y: { value: 1e9 }, ligado: { value: 0 } };
// quanto a peça já virou vidro (escurece a borda, para o vidro aparecer no branco)
export const BORDA = { value: 0 };

// a forma da coroa (o molar de dente.js): a lente e o alinhador saem dela
const forma = { ctrl: CTRL_REAL, ponto: pontoReal };

/** Trecho do perfil da parede de fora: da altura y0 até passar da ponta das cúspides (r ainda >= rMin). */
function perfilFora(n, y0, rMin) {
  const perfil = perfilLiso(forma.ctrl, 260);
  const i0 = perfil.findIndex((q) => q.r > 3.6);
  let i1 = perfil.length - 1;
  while (i1 > i0 && perfil[i1].r < rMin) i1--;
  const trecho = perfil.slice(i0, i1 + 1).filter((q) => q.y >= y0);
  // reamostra em n pontos
  return Array.from({ length: n }, (_, k) => trecho[Math.round((k / (n - 1)) * (trecho.length - 1))]);
}

/** A lente de contato dental: lâmina fina que cobre a face da frente da coroa (+z), mais grossa no meio. */
export function geometriaFaceta({ nU = 72, nV = 96 } = {}) {
  const perfil = perfilFora(nV, 3.05, 2.0);
  const meio = Math.PI / 2, abre = 0.86;
  const base = new Float32Array(nU * nV * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < nU; i++) {
    const theta = meio - abre + (2 * abre * i) / (nU - 1);
    for (let j = 0; j < nV; j++) {
      forma.ponto(p, theta, perfil[j]);
      base.set([p.x, p.y, p.z], (i * nV + j) * 3);
    }
  }
  const g0 = new THREE.BufferGeometry();
  g0.setAttribute('position', new THREE.BufferAttribute(base, 3));
  g0.setIndex(indices(nU, nV, false));
  g0.computeVertexNormals();
  const n0 = g0.attributes.normal;
  // espessura: 0 nas bordas, ~0,45 mm no meio
  const esp = (i, j) => {
    const u = i / (nU - 1), v = j / (nV - 1);
    return 0.45 * Math.sin(Math.PI * u) ** 0.45 * Math.sin(Math.PI * v) ** 0.45;
  };
  const pos = new Float32Array(nU * nV * 3 * 2);
  for (let i = 0; i < nU; i++) {
    for (let j = 0; j < nV; j++) {
      const k = i * nV + j;
      const nx = n0.getX(k), ny = n0.getY(k), nz = n0.getZ(k);
      const e = esp(i, j), dentro = 0.05;
      pos.set([base[k * 3] + nx * (dentro + e), base[k * 3 + 1] + ny * (dentro + e), base[k * 3 + 2] + nz * (dentro + e)], k * 3);
      pos.set([base[k * 3] + nx * dentro, base[k * 3 + 1] + ny * dentro, base[k * 3 + 2] + nz * dentro], (nU * nV + k) * 3);
    }
  }
  const fora = indices(nU, nV, false);
  const dentroIdx = fora.map((x) => x + nU * nV);
  for (let t = 0; t < dentroIdx.length; t += 3) [dentroIdx[t + 1], dentroIdx[t + 2]] = [dentroIdx[t + 2], dentroIdx[t + 1]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex([...fora, ...dentroIdx]);
  g.computeVertexNormals();
  return g;
}

/** O alinhador: casca transparente por cima da coroa, aberta embaixo. */
export function geometriaAlinhador({ nTheta = 140 } = {}) {
  const perfil = perfilFora(120, 4.3, 0);
  perfil.push({ r: 0, y: perfil[perfil.length - 1].y, s: 1 }); // fecha no polo de cima
  const g = superficie(nTheta, perfil, forma.ponto);
  return afasta(g, 0.34);
}

/** Uma plaquinha da escala de cor (o corpo na cor) e a haste. */
export function geometriasEscala() {
  const f = new THREE.Shape();
  f.moveTo(-2.7, 3.2);
  f.quadraticCurveTo(-2.7, 4.2, -1.8, 4.2);
  f.lineTo(1.8, 4.2);
  f.quadraticCurveTo(2.7, 4.2, 2.7, 3.2);
  f.lineTo(2.8, -0.2);
  f.bezierCurveTo(2.8, -3.3, 1.5, -4.9, 0, -4.9);
  f.bezierCurveTo(-1.5, -4.9, -2.8, -3.3, -2.8, -0.2);
  f.lineTo(-2.7, 3.2);
  const corpo = new THREE.ExtrudeGeometry(f, {
    depth: 0.9, bevelEnabled: true, bevelThickness: 0.55, bevelSize: 0.5, bevelSegments: 4, curveSegments: 16,
  });
  corpo.translate(0, 0, -0.45);
  const haste = new THREE.CapsuleGeometry(0.55, 5.6, 6, 16);
  haste.translate(0, 4.2 + 3.2, 0);
  return { corpo, haste };
}

// ---------------------------------------------------------------- pilar (abutment)
function torno(pontos, segmentos = 160) {
  return new THREE.LatheGeometry(pontos.map(([r, y]) => new THREE.Vector2(r, y)), segmentos);
}
/** arredonda um perfil poligonal: cada canto vira um arco curto (perfis de peça usinada) */
function chanfra(pontos, raio = 0.08, passos = 4) {
  const out = [pontos[0]];
  for (let i = 1; i < pontos.length - 1; i++) {
    const [x0, y0] = pontos[i - 1], [x1, y1] = pontos[i], [x2, y2] = pontos[i + 1];
    const d1 = Math.hypot(x1 - x0, y1 - y0), d2 = Math.hypot(x2 - x1, y2 - y1);
    const k = Math.min(raio, d1 / 2, d2 / 2);
    const a = [x1 + ((x0 - x1) / d1) * k, y1 + ((y0 - y1) / d1) * k];
    const b = [x1 + ((x2 - x1) / d2) * k, y1 + ((y2 - y1) / d2) * k];
    for (let s = 0; s <= passos; s++) {
      const t = s / passos;
      out.push([
        (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * x1 + t * t * b[0],
        (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * y1 + t * t * b[1],
      ]);
    }
  }
  out.push(pontos[pontos.length - 1]);
  return out;
}

export function geometriasPilar() {
  const { margem } = MEDIDAS;
  const anel = torno(chanfra([[0.01, 0], [2.95, 0], [3.05, 0.1], [3.05, 0.66], [2.98, 0.76], [2.85, 0.76]], 0.05));
  const colar = torno(chanfra([
    [2.85, 0.76], [3.04, 0.79], [3.12, 1.0], [3.42, 1.9], [3.62, margem - 0.06], [3.62, margem], [3.2, margem + 0.02],
    [3.12, 3.3], [2.86, 5.4], [2.62, 6.05], [2.2, 6.2], [0.86, 6.2], [0.82, 6.12],
  ], 0.07), 160);
  const furo = torno([[0.82, 6.12], [0.8, 4.8], [0.0, 4.75]], 48);
  const hex = new THREE.CylinderGeometry(1.35, 1.35, 1.5, 6, 1);
  hex.translate(0, -0.75, 0);
  const pino = new THREE.CylinderGeometry(1.0, 1.05, 1.2, 40, 1);
  pino.translate(0, -2.0, 0);
  return { anel, colar, furo, hex, pino };
}

// ---------------------------------------------------------------- implante (rosca)
export function geometriaRosca({ nTheta = 152, nAltura = 400 } = {}) {
  const { apice, rImplante: R0 } = MEDIDAS;
  const passo = 1.05, prof = 0.5;
  const yTopoRosca = -1.2, yColar = -1.0;
  const rosca = (u) => Math.min(suave(0.0, 0.32, u), 1 - suave(0.46, 0.78, u)); // 1 na crista, 0 no vale
  // de baixo para cima (a face fica para fora): o polo do ápice, depois a parede até o topo
  const perfil = [{ y: apice, polo: true }];
  for (let j = 0; j < nAltura; j++) perfil.push({ y: lerp(apice, 0.02, j / (nAltura - 1)) });
  return superficie(nTheta, perfil, (p, theta, { y, polo }) => {
    if (polo) { p.set(0, apice - 0.02, 0); return; }
    const Rmaior = lerp(R0, 2.62, suave(-5.5, -11.6, y));
    let r;
    if (y > yColar) {
      r = lerp(R0, R0 - 0.22, suave(-0.2, 0.02, y));
    } else {
      const fase = ((y / passo + theta / DOIS_PI) % 1 + 1) % 1;
      const entra = suave(yColar, yTopoRosca - 0.6, y);
      r = Rmaior - prof * (1 - rosca(fase) * entra);
      if (y > yTopoRosca - 0.6) r = lerp(R0, r, suave(yColar, yTopoRosca - 0.6, y));
    }
    const yPonta = apice + 1.5;
    if (y < yPonta) {
      const t = (yPonta - y) / 1.5;
      r *= Math.sqrt(Math.max(0, 1 - t * t * 0.92));
    }
    const wCanal = suave(-7.2, -10.4, y);
    if (wCanal > 0) {
      let c = 0;
      for (let k = 0; k < 3; k++) c = Math.max(c, Math.exp(-((distAng(theta, 0.4 + (k * DOIS_PI) / 3) / 0.2) ** 2)));
      r -= 0.62 * c * wCanal;
    }
    p.set(r * Math.cos(theta), y, r * Math.sin(theta));
  });
}

export function geometriasTopoRosca() {
  const forma = new THREE.Shape();
  forma.absarc(0, 0, MEDIDAS.rImplante - 0.22, 0, DOIS_PI, false);
  const buraco = new THREE.Path();
  for (let k = 0; k <= 6; k++) {
    const a = (k / 6) * DOIS_PI;
    const x = 1.38 * Math.cos(a), z = 1.38 * Math.sin(a);
    k === 0 ? buraco.moveTo(x, z) : buraco.lineTo(x, z);
  }
  forma.holes.push(buraco);
  const plataforma = new THREE.ShapeGeometry(forma, 48);
  plataforma.rotateX(-Math.PI / 2);
  plataforma.translate(0, 0.02, 0);
  const encaixe = new THREE.CylinderGeometry(1.38, 1.38, 2.2, 6, 1, true);
  encaixe.translate(0, -1.08, 0);
  const fundo = new THREE.CircleGeometry(1.38, 6);
  fundo.rotateX(-Math.PI / 2);
  fundo.translate(0, -2.15, 0);
  return { plataforma, encaixe, fundo };
}

// ---------------------------------------------------------------- materiais
/** A silhueta da sombra cortada como a peça: o que já virou pontos não faz sombra. */
export const silhuetaCortada = (m) => patch(m, { corte: 'acima', chave: '-silhueta' });

/** Corte do escaneamento: descarta o que está acima (peça) ou abaixo (nuvem de pontos) da altura do corte. */
function patch(m, { borda = false, corte = null, extra = null, chave = '' } = {}) {
  m.userData.corte = corte;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uBorda = BORDA;
    sh.uniforms.uCorte = CORTE.y;
    sh.uniforms.uCorteLigado = CORTE.ligado;
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'varying float vMundoY;\nvoid main() {')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vMundoY = (modelMatrix * vec4(transformed, 1.0)).y;');
    const inicio = corte ? `if (uCorteLigado > 0.5 && vMundoY ${corte === 'acima' ? '>' : '<'} uCorte) discard;\n` : '';
    sh.fragmentShader = 'uniform float uBorda; uniform float uCorte; uniform float uCorteLigado; varying float vMundoY;\n'
      + sh.fragmentShader.replace('void main() {', `void main() {\n${inicio}`);
    if (borda) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `{
          float fr = 1.0 - saturate( dot( normal, geometryViewDir ) );
          outgoingLight *= 1.0 - uBorda * ( 0.6 * fr * fr + 0.05 );
        }
        #include <opaque_fragment>`);
    }
    extra?.(sh);
  };
  m.customProgramCacheKey = () => `alvio-${borda ? 'b' : ''}${corte || ''}${chave}`;
  return m;
}

export const COBALTO = new THREE.Color('#6b6964');

export function materiais() {
  // o esmalte da coroa (dente.js): marfim nos vértices, verniz, luz quente que atravessa a borda
  const ceramica = patch(new THREE.MeshPhysicalMaterial(PARAMS_ESMALTE), { borda: true, corte: 'acima', extra: shaderEsmalte, chave: '-esmalte' });
  const polido = patch(new THREE.MeshPhysicalMaterial({
    color: '#dfe3e8', metalness: 1, roughness: 0.09, envMapIntensity: 1.15, thickness: 3, ior: 1.5,
  }), { borda: true, corte: 'acima' });
  const titanio = patch(new THREE.MeshPhysicalMaterial({
    color: '#d3d8de', metalness: 1, roughness: 0.2, envMapIntensity: 1.1, thickness: 3, ior: 1.5,
  }), { borda: true, corte: 'acima' });
  const anodizado = patch(new THREE.MeshPhysicalMaterial({
    color: '#5574d4', metalness: 0.7, roughness: 0.32, iridescence: 0.18, iridescenceIOR: 1.9,
    iridescenceThicknessRange: [260, 420], envMapIntensity: 1.1, thickness: 2, ior: 1.5,
  }), { borda: true, corte: 'acima' });
  const escuro = patch(new THREE.MeshStandardMaterial({ color: '#2a3038', roughness: 0.55, metalness: 0.4, side: THREE.DoubleSide }), { corte: 'acima' });
  // a lente: cerâmica mais branca e um pouco translúcida
  const faceta = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04,
    transparent: true, opacity: 1, envMapIntensity: 1.0, side: THREE.DoubleSide,
  });
  // o alinhador: plástico transparente, um pouco fosco
  const alinhador = new THREE.MeshPhysicalMaterial({
    color: '#eef3fb', roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.5,
    side: THREE.DoubleSide, transparent: true, opacity: 1, depthWrite: false,
  });
  alinhador.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `{
        float fr = 1.0 - abs( dot( normal, geometryViewDir ) );
        diffuseColor.a *= mix( 0.1, 0.78, pow( fr, 1.6 ) );
      }
      #include <opaque_fragment>`);
  };
  alinhador.customProgramCacheKey = () => 'alvio-alinhador';
  // a nuvem de pontos do escaneamento: aparece acima do corte
  const pontos = patch(new THREE.PointsMaterial({
    color: COBALTO, size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false,
  }), { corte: 'abaixo' });
  return { ceramica, polido, titanio, anodizado, escuro, faceta, alinhador, pontos };
}

// cores da escala (do mais amarelado ao mais branco)
export const ESCALA = [
  ['A3,5', '#d6bf92'], ['A3', '#dfcaa1'], ['A2', '#e7d6b4'], ['A1', '#ede1c8'],
  ['B1', '#f2ebdb'], ['BL2', '#f7f3ea'], ['BL1', '#fbfaf6'],
];

/** pontos tirados dos vértices de uma geometria (um a cada `passo`) */
export function nuvem(geos, passo, mat) {
  const pts = [];
  let semente = 7;
  const sorteio = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
  for (const g of geos) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (sorteio() > 1 / passo) continue;
      // um tico de ruído: nuvem de scanner, não malha
      const j = () => (sorteio() - 0.5) * 0.06;
      pts.push(p.getX(i) + j(), p.getY(i) + j(), p.getZ(i) + j());
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const n = new THREE.Points(g, mat);
  n.visible = false;
  return n;
}

/** Monta o implante e as peças das demonstrações. Tudo na posição montada; o palco mexe. */
export function criaImplante({ leve = false } = {}) {
  const mat = materiais();
  const raiz = new THREE.Group();
  const SOMBRA = 1; // camada que entra na sombra

  const coroa = new THREE.Group();
  const gCoroa = geometriaDenteReal(leve ? { nTheta: 180, nPerfil: 160 } : undefined);
  coroa.add(new THREE.Mesh(gCoroa, mat.ceramica));

  const pilar = new THREE.Group();
  const gp = geometriasPilar();
  pilar.add(
    new THREE.Mesh(gp.anel, mat.anodizado),
    new THREE.Mesh(gp.colar, mat.polido),
    new THREE.Mesh(gp.furo, mat.escuro),
    new THREE.Mesh(gp.hex, mat.titanio),
    new THREE.Mesh(gp.pino, mat.titanio),
  );

  const rosca = new THREE.Group();
  const gr = geometriaRosca(leve ? { nTheta: 132, nAltura: 360 } : undefined);
  const gt = geometriasTopoRosca();
  rosca.add(
    new THREE.Mesh(gr, mat.titanio),
    new THREE.Mesh(gt.plataforma, mat.polido),
    new THREE.Mesh(gt.encaixe, mat.escuro),
    new THREE.Mesh(gt.fundo, mat.escuro),
  );

  // nuvem de pontos de cada peça (escaneamento), presa à peça
  coroa.add(nuvem([gCoroa], leve ? 4 : 3, mat.pontos));
  pilar.add(nuvem([gp.colar, gp.anel], 3, mat.pontos));
  rosca.add(nuvem([gr], leve ? 10 : 7, mat.pontos));

  // a lente e o alinhador ficam presos à coroa
  const faceta = new THREE.Mesh(geometriaFaceta(), mat.faceta);
  faceta.visible = false;
  coroa.add(faceta);
  const alinhador = new THREE.Mesh(geometriaAlinhador(), mat.alinhador);
  alinhador.visible = false;
  coroa.add(alinhador);

  // a escala de cor: plaquinhas em roda em volta da coroa (gira à parte)
  const escala = new THREE.Group();
  const ge = geometriasEscala();
  const hasteMat = new THREE.MeshPhysicalMaterial({ color: '#cfd6df', roughness: 0.35, clearcoat: 0.6 });
  const placas = ESCALA.map(([nome, cor], i) => {
    const pl = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.22, transparent: true });
    pl.add(new THREE.Mesh(ge.corpo, m));
    pl.userData = { nome, cor: new THREE.Color(cor), mat: m };
    escala.add(pl);
    return pl;
  });
  escala.visible = false;
  raiz.add(coroa, pilar, rosca, escala);

  raiz.traverse((o) => { if (o.isMesh) o.layers.enable(SOMBRA); });
  return { raiz, coroa, pilar, rosca, faceta, alinhador, escala, placas, hasteMat, mat, SOMBRA };
}
