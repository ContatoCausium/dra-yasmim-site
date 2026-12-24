// Luz de estúdio para cerâmica e metal polido: uma sala virtual com caixas de luz (planos que emitem), passada
// pelo PMREM para virar o reflexo do material. As faixas verticais desenham os riscos claros no titânio; o teto
// grande dá o brilho macio da coroa; o chão escuro dá o contraste embaixo do metal. Tudo num azul-gelo frio,
// como a sala clara e desfocada do hero.
import * as THREE from 'three';

function caixaDeLuz(cena, { w, h, pos, alvo, cor = '#ffffff', forca = 1 }) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(forca), side: THREE.DoubleSide, toneMapped: false }),
  );
  m.position.set(...pos);
  m.lookAt(new THREE.Vector3(...alvo));
  cena.add(m);
  return m;
}

export function criaAmbiente(renderer) {
  const sala = new THREE.Scene();
  sala.background = new THREE.Color('#bcbbb8').multiplyScalar(0.55);

  // paredes: um cubo grande com degradê vertical (claro em cima, escuro embaixo)
  const paredes = new THREE.Mesh(
    new THREE.BoxGeometry(30, 20, 30),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      toneMapped: false,
      uniforms: {},
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 vP;
        void main(){
          float t = clamp((vP.y + 10.) / 20., 0., 1.);
          vec3 baixo = vec3(0.40, 0.395, 0.385);
          vec3 meio = vec3(0.58, 0.575, 0.56);
          vec3 cima = vec3(1.0, 0.99, 0.975);
          vec3 c = mix(baixo, meio, smoothstep(0.15, 0.5, t));
          c = mix(c, cima, smoothstep(0.55, 0.95, t));
          gl_FragColor = vec4(c, 1.);
        }`,
    }),
  );
  sala.add(paredes);

  // teto: a caixa grande que dá o brilho largo da cerâmica
  caixaDeLuz(sala, { w: 12, h: 9, pos: [0, 9.5, 1], alvo: [0, 0, 0], cor: '#fffdfa', forca: 3.2 });
  // faixas altas dos lados: os riscos verticais no metal
  caixaDeLuz(sala, { w: 1.6, h: 12, pos: [-9, 1.5, 3], alvo: [0, 1.5, 0], cor: '#ffffff', forca: 6.0 });
  caixaDeLuz(sala, { w: 1.0, h: 12, pos: [9, 1.5, 4], alvo: [0, 1.5, 0], cor: '#f7f3ee', forca: 4.2 });
  // recorte atrás, à direita, para desenhar a borda
  caixaDeLuz(sala, { w: 3, h: 10, pos: [6, 2, -9], alvo: [0, 1, 0], cor: '#fffdfa', forca: 3.0 });
  // frente baixa: preenche a face de baixo da coroa e o colar
  caixaDeLuz(sala, { w: 14, h: 3, pos: [0, -2.5, 10], alvo: [0, 0.5, 0], cor: '#eceae6', forca: 1.1 });
  // cartão claro no chão, na frente: o colar polido e a base da coroa refletem para baixo
  caixaDeLuz(sala, { w: 18, h: 9, pos: [0, -7.5, 7], alvo: [0, 0, 0], cor: '#f7f5f2', forca: 2.4 });
  // duas faixas escuras na frente, dos lados: o contraste que faz o metal parecer cromado
  caixaDeLuz(sala, { w: 2.2, h: 14, pos: [-5, 0, 9], alvo: [0, 0, 0], cor: '#000000', forca: 0 });
  caixaDeLuz(sala, { w: 1.6, h: 14, pos: [5.5, 0, 9], alvo: [0, 0, 0], cor: '#000000', forca: 0 });
  // painel frio grande à esquerda, de leve (o tom gelo do reflexo)
  caixaDeLuz(sala, { w: 8, h: 8, pos: [-8, 3, -6], alvo: [0, 0, 0], cor: '#e6e4e0', forca: 1.2 });

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(sala, 0.02, 0.1, 100).texture;
  pmrem.dispose();
  sala.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return env;
}
