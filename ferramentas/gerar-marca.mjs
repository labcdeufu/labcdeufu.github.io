// Gera os arquivos da marca LabCD&E (símbolo e logotipo) em img/.
// Uso: node ferramentas/gerar-marca.mjs
//      node ferramentas/gerar-marca.mjs --sortear saida.html   (mostra outros sorteios para o símbolo)
//
// O símbolo é uma simulação de Monte Carlo: pontos sorteados em um quadrado, e os que caem
// dentro do quarto de círculo servem para estimar π. Dos 14 pontos, 11 caem dentro:
// 4 × 11/14 = 22/7 ≈ 3,14.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pathToFileURL } from 'node:url';

export const COR = { azul: '#2B3FE0', noite: '#0E1330', ipe: '#FFC629', branco: '#FFFFFF', papel: '#F6F5F1' };
const n = (v) => +v.toFixed(2);

/* ---------- Símbolo ---------- */

export const LADO = 58; // lado do quadro
const CANTO = 14;       // raio dos cantos do quadro
const PONTO = 4.4;      // raio de cada ponto
const RECUO = 7;        // o quadrado da simulação fica recuado da borda, para nenhum ponto encostar nela
const ARCO = LADO - 2 * RECUO; // raio do quarto de círculo, com centro no canto inferior esquerdo do quadrado
const dentroDoArco = ([x, y]) => Math.hypot(x - RECUO, y - (LADO - RECUO)) < ARCO;

// O sorteio escolhido (semente 3379 de `sortear`). Fica escrito aqui para a marca nunca mudar sozinha.
export const PONTOS = [[10.5,33.2],[49.7,9.8],[43.7,45.3],[32.5,26.7],[15,13.6],[19.8,50.5],[50.2,26.7],[36.1,9.6],[32,46],[7.9,22.2],[10,43.9],[23.2,37.2],[20.5,26.7],[41.6,34]];

function aleatorio(a) { // mulberry32
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function cabe([x, y]) {
  if (x < RECUO || y < RECUO || x > LADO - RECUO || y > LADO - RECUO) return false;
  for (const cx of [CANTO, LADO - CANTO]) for (const cy of [CANTO, LADO - CANTO]) {
    const noCanto = (cx === CANTO ? x < cx : x > cx) && (cy === CANTO ? y < cy : y > cy);
    if (noCanto && Math.hypot(x - cx, y - cy) > CANTO - PONTO - 2) return false;
  }
  return Math.abs(Math.hypot(x - RECUO, y - (LADO - RECUO)) - ARCO) >= PONTO + 1; // nenhum ponto em cima do arco
}
/** Sorteia `quantos` pontos bem espalhados: a cada passo, fica o candidato mais longe dos outros. */
export function sortear(semente, quantos = 14) {
  const rnd = aleatorio(semente), pts = [];
  while (pts.length < quantos) {
    let melhor = null, longe = -1;
    for (let k = 0; k < 60; k++) {
      const p = [rnd() * LADO, rnd() * LADO];
      if (!cabe(p)) continue;
      const d = pts.length ? Math.min(...pts.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1]))) : 99;
      if (d > longe) { longe = d; melhor = p; }
    }
    if (melhor) pts.push(melhor.map((v) => +v.toFixed(1)));
  }
  let folga = 99;
  for (let i = 0; i < quantos; i++) for (let j = 0; j < i; j++) folga = Math.min(folga, Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]));
  return { pts, dentro: pts.filter(dentroDoArco).length, folga };
}

const circulo = (cx, cy, r) => `M${n(cx - r)} ${n(cy)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const mover = (dx, dy, escala) => (dx || dy || escala !== 1 ? ` transform="translate(${n(dx)} ${n(dy)}) scale(${escala})"` : '');

/** A parte do disco que fica dentro do quadro, já com o contorno dos cantos (sem depender de recorte). */
function disco(canto) {
  const cx = RECUO, cy = LADO - RECUO;
  if (!canto) {
    const c = Math.sqrt(ARCO ** 2 - RECUO ** 2);
    return `M0 ${n(cy - c)}V${LADO}H${n(cx + c)}A${ARCO} ${ARCO} 0 0 0 0 ${n(cy - c)}z`;
  }
  // Onde o arco cruza o canto arredondado de cima, à esquerda. O de baixo, à direita, é o espelho.
  const bx = canto, by = canto, d = Math.hypot(bx - cx, by - cy);
  const a = (ARCO ** 2 - canto ** 2 + d ** 2) / (2 * d), h = Math.sqrt(ARCO ** 2 - a ** 2);
  const px = cx + (a * (bx - cx)) / d - (h * -(by - cy)) / d, py = cy + (a * (by - cy)) / d - (h * (bx - cx)) / d;
  const r = `A${canto} ${canto} 0 0 0`;
  return `M${n(px)} ${n(py)}${r} 0 ${canto}V${LADO - canto}${r} ${canto} ${LADO}H${LADO - canto}${r} ${n(LADO - py)} ${n(LADO - px)}A${ARCO} ${ARCO} 0 0 0 ${n(px)} ${n(py)}z`;
}

/** O quadro da simulação. `cheio` tira os cantos arredondados (para ícones que o sistema já arredonda). */
export function simbolo({ pontos = PONTOS, dx = 0, dy = 0, escala = 1, cheio = false } = {}) {
  const marcas = (cor, quais) => `<g fill="${cor}">${quais.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${PONTO}"/>`).join('')}</g>`;
  return `<g${mover(dx, dy, escala)}><rect width="${LADO}" height="${LADO}" rx="${cheio ? 0 : CANTO}" fill="${COR.noite}"/><path d="${disco(cheio ? 0 : CANTO)}" fill="${COR.azul}"/>` +
    marcas(COR.branco, pontos.filter(dentroDoArco)) + marcas(COR.ipe, pontos.filter((p) => !dentroDoArco(p))) + '</g>';
}
/** Versão em uma cor só: o disco com os pontos vazados e os pontos de fora cheios. */
export function simboloMono({ cor, dx = 0, dy = 0, escala = 1 } = {}) {
  const furos = PONTOS.filter(dentroDoArco).map(([x, y]) => circulo(x, y, PONTO)).join('');
  const fora = PONTOS.filter((p) => !dentroDoArco(p)).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${PONTO}"/>`).join('');
  return `<g${mover(dx, dy, escala)} fill="${cor}"><path fill-rule="evenodd" d="${disco(CANTO)}${furos}"/>${fora}</g>`;
}

/* ---------- Letras ---------- */

const BASE = 48;   // linha de base: o nome fica centrado na altura do símbolo
const CAIXA = 38;  // altura das maiúsculas
const MEIO = 28;   // altura das minúsculas
const SOBRA = 0.5; // quanto as formas redondas passam das linhas
const V = 8, H = 7; // traço vertical e traço horizontal
const y = (v) => n(BASE - v); // as letras são descritas de baixo para cima
const ret = (x, y0, w, h) => `M${n(x)} ${y(y0 + h)}h${n(w)}v${n(h)}h${n(-w)}z`;
const anel = (cx, cy, ro, rx, ry) =>
  `M${n(cx - ro)} ${y(cy)}a${ro} ${ro} 0 1 0 ${2 * ro} 0a${ro} ${ro} 0 1 0 ${-2 * ro} 0z` +
  `M${n(cx - rx)} ${y(cy)}a${rx} ${ry} 0 1 1 ${2 * rx} 0a${rx} ${ry} 0 1 1 ${-2 * rx} 0z`;

// O "&" vem da Montserrat SemiBold (licença SIL OFL 1.1), em unidades da fonte. As outras letras são desenhadas aqui.
const E_COMERCIAL = { caixa: 700, x0: 41, x1: 688, d: 'M688 -70L600 -154C629 -199 650 -253 663 -314L562 -347C553 -302 540 -262 523 -229L372 -373C473 -430 515 -482 515 -554C515 -649 441 -708 328 -708C205 -708 125 -641 125 -543C125 -492 146 -446 203 -389C89 -325 41 -264 41 -177C41 -67 148 10 296 10C388 10 468 -20 531 -74L619 11ZM328 -619C380 -619 409 -592 409 -552C409 -514 383 -485 302 -441C252 -491 239 -514 239 -545C239 -588 272 -619 328 -619ZM305 -92C219 -92 163 -132 163 -190C163 -240 191 -277 272 -322L457 -145C414 -110 363 -92 305 -92Z' };

// Cada letra devolve as hastes (retângulos, que podem se sobrepor), as formas com miolo vazado e a largura.
const LETRAS = {
  L: (x) => ({ hastes: ret(x, 0, V, CAIXA) + ret(x, 0, 21, H), largura: 21 }),
  a: (x) => {
    const ro = MEIO / 2 + SOBRA;
    return { vazadas: anel(x + ro, MEIO / 2, ro, ro - V, ro - H), hastes: ret(x + 2 * ro - V, 0, V, MEIO), largura: 2 * ro };
  },
  b: (x) => {
    const ro = MEIO / 2 + SOBRA;
    return { hastes: ret(x, 0, V, CAIXA), vazadas: anel(x + ro, MEIO / 2, ro, ro - V, ro - H), largura: 2 * ro };
  },
  C: (x) => {
    const ro = CAIXA / 2 + SOBRA, rx = ro - V, ry = ro - H, cx = x + ro, cy = CAIXA / 2;
    const ang = (40 * Math.PI) / 180, c = Math.cos(ang), s = Math.sin(ang);
    const t = 1 / Math.hypot(c / rx, s / ry);
    return {
      vazadas: `M${n(cx + ro * c)} ${y(cy + ro * s)}A${ro} ${ro} 0 1 0 ${n(cx + ro * c)} ${y(cy - ro * s)}` +
               `L${n(cx + t * c)} ${y(cy - t * s)}A${rx} ${ry} 0 1 1 ${n(cx + t * c)} ${y(cy + t * s)}z`,
      largura: ro + ro * c,
    };
  },
  D: (x) => {
    const ro = CAIXA / 2, largura = 30, xf = x + largura - ro;
    return {
      vazadas: `M${n(x)} ${y(CAIXA)}H${n(xf)}A${ro} ${ro} 0 0 1 ${n(xf)} ${y(0)}H${n(x)}z` +
               `M${n(x + V)} ${y(CAIXA - H)}V${y(H)}H${n(xf)}A${ro - V} ${ro - H} 0 0 0 ${n(xf)} ${y(CAIXA - H)}z`,
      largura,
    };
  },
  '&': (x) => {
    const e = CAIXA / E_COMERCIAL.caixa;
    return { e: `<path d="${E_COMERCIAL.d}" transform="translate(${n(x - E_COMERCIAL.x0 * e)} ${BASE}) scale(${+e.toFixed(5)})"/>`, largura: (E_COMERCIAL.x1 - E_COMERCIAL.x0) * e };
  },
  E: (x) => ({
    hastes: ret(x, 0, V, CAIXA) + ret(x, CAIXA - H, 21, H) + ret(x, 0, 21, H) + ret(x, (CAIXA - H) / 2 + 0.5, 18.5, H),
    largura: 21,
  }),
};
// Espaço depois de cada letra, ajustado no olho.
const ESPACOS = { L: 3.5, a: 8.5, b: 6.5, C: 5.5, D: 5, '&': 4.5, E: 0 };

/** O nome "LabCD&E": hastes e formas vazadas das letras, o "&" à parte (para poder ter outra cor) e a largura. */
export const NOME = (() => {
  let x = 0, hastes = '', vazadas = '', e = '';
  for (const letra of 'LabCD&E') {
    const l = LETRAS[letra](x);
    hastes += l.hastes || '';
    vazadas += l.vazadas || '';
    e += l.e || '';
    x += l.largura + ESPACOS[letra];
  }
  return { hastes, vazadas, e, largura: n(x) };
})();

export function nome({ cor, corE = cor, dx = 0, dy = 0 } = {}) {
  const t = dx || dy ? ` transform="translate(${n(dx)} ${n(dy)})"` : '';
  return `<g fill="${cor}"${t}><path d="${NOME.hastes}"/><path fill-rule="evenodd" d="${NOME.vazadas}"/><g${corE === cor ? '' : ` fill="${corE}"`}>${NOME.e}</g></g>`;
}

/* ---------- Arquivos ---------- */

export const VAO = 16; // espaço entre símbolo e nome
export const LARGURA = n(LADO + VAO + NOME.largura);
const svg = (w, h, corpo, titulo = 'LabCD&amp;E') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(w)} ${n(h)}" role="img" aria-label="${titulo}"><title>${titulo}</title>${corpo}</svg>\n`;

function horizontal(marca, cores) {
  return svg(LARGURA, LADO, marca + nome({ ...cores, dx: LADO + VAO }));
}
function vertical(cores) {
  const e = 1.7, larg = Math.max(LADO * e, NOME.largura), topo = LADO * e + 18;
  return svg(larg, topo + CAIXA + 1, simbolo({ dx: (larg - LADO * e) / 2, escala: e }) + nome({ ...cores, dx: (larg - NOME.largura) / 2, dy: topo - (BASE - CAIXA) }));
}

function previaDeSorteios(arquivo) {
  const bons = [];
  for (let s = 1; s <= 4000; s++) { const t = sortear(s); if (t.dentro === 11) bons.push({ s, ...t }); }
  bons.sort((a, b) => b.folga - a.folga);
  writeFileSync(arquivo, `<!doctype html><meta charset="utf-8"><body style="margin:24px;display:flex;flex-wrap:wrap;gap:24px;font:12px system-ui;background:${COR.papel}">` +
    bons.slice(0, 18).map((t) => `<div><svg viewBox="0 0 58 58" width="170">${simbolo({ pontos: t.pts })}</svg><br>semente ${t.s}, folga ${t.folga.toFixed(1)}</div>`).join(''));
  console.log(bons.slice(0, 18).map((t) => `${t.s}: ${JSON.stringify(t.pts)}`).join('\n'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] === '--sortear') {
    previaDeSorteios(process.argv[3] || 'sorteios.html');
  } else {
    const pasta = new URL('../img/', import.meta.url);
    mkdirSync(pasta, { recursive: true });
    const emCores = { cor: COR.noite, corE: COR.azul };
    const arquivos = {
      'simbolo.svg': svg(LADO, LADO, simbolo(), 'Símbolo do LabCD&amp;E'),
      'simbolo-cheio.svg': svg(LADO, LADO, simbolo({ cheio: true }), 'Símbolo do LabCD&amp;E'),
      'simbolo-mono.svg': svg(LADO, LADO, simboloMono({ cor: COR.noite }), 'Símbolo do LabCD&amp;E'),
      'simbolo-mono-branco.svg': svg(LADO, LADO, simboloMono({ cor: COR.branco }), 'Símbolo do LabCD&amp;E'),
      'logo.svg': horizontal(simbolo(), emCores),
      'logo-negativo.svg': horizontal(simbolo(), { cor: COR.branco }),
      'logo-mono.svg': horizontal(simboloMono({ cor: COR.noite }), { cor: COR.noite }),
      'logo-mono-branco.svg': horizontal(simboloMono({ cor: COR.branco }), { cor: COR.branco }),
      'logo-vertical.svg': vertical(emCores),
      'logo-vertical-negativo.svg': vertical({ cor: COR.branco }),
    };
    arquivos['favicon.svg'] = arquivos['simbolo.svg'];
    for (const [arquivo, conteudo] of Object.entries(arquivos)) writeFileSync(new URL(arquivo, pasta), conteudo);
    console.log(`${Object.keys(arquivos).length} arquivos em img/. Logotipo com ${LARGURA} x ${LADO}.`);

    // Os PNGs (ícone do iPhone e cartão para redes sociais) dependem do `sips`, que só existe no macOS.
    const e = 2.7, cartao = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="${COR.noite}"/>` +
      simbolo({ dx: (1200 - LARGURA * e) / 2, dy: (630 - LADO * e) / 2, escala: e }) +
      `<g transform="translate(${n((1200 - LARGURA * e) / 2)} ${n((630 - LADO * e) / 2)}) scale(${e})">${nome({ cor: COR.branco, dx: LADO + VAO })}</g></svg>`;
    try {
      const rascunho = mkdtempSync(join(tmpdir(), 'marca-'));
      const png = (nomeDoArquivo, fonte, largura) => {
        writeFileSync(join(rascunho, 'fonte.svg'), fonte);
        execFileSync('sips', ['-s', 'format', 'png', '--resampleWidth', String(largura), join(rascunho, 'fonte.svg'), '--out', fileURLToPath(new URL(nomeDoArquivo, pasta))], { stdio: 'ignore' });
      };
      png('apple-touch-icon.png', arquivos['simbolo-cheio.svg'], 180);
      png('cartao.png', cartao, 1200);
      console.log('PNGs: apple-touch-icon.png e cartao.png.');
    } catch {
      console.log('PNGs não gerados: o comando sips não está disponível (só no macOS).');
    }
  }
}
