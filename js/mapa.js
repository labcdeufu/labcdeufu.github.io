// Mapa da sala: planta vista de cima, com um quadrinho por computador.
// Os dados vêm de js/maquinas.js e os nomes dos computadores, de js/homenageados.js; aqui ficam o desenho
// da sala, a ficha que abre em cada máquina e a galeria de quem dá nome a cada uma.
(() => {
  'use strict';
  const secao = document.getElementById('mapa'), palco = document.getElementById('mapa-palco');
  if (!secao || !palco) return;
  const dados = window.LAB_MAQUINAS;
  if (!dados || !Array.isArray(dados.maquinas) || !dados.maquinas.length) {
    secao.hidden = true;
    document.querySelector('nav a[href="#mapa"]')?.remove();
    return;
  }

  const SVG = 'http://www.w3.org/2000/svg';
  const montar = (e, props, filhos) => {
    for (const [k, v] of Object.entries(props)) if (v !== undefined && v !== false) e.setAttribute(k, v);
    e.append(...filhos.filter((f) => f !== null && f !== undefined && f !== false));
    return e;
  };
  const s = (tag, props = {}, ...filhos) => montar(document.createElementNS(SVG, tag), props, filhos);
  const h = (tag, props = {}, ...filhos) => montar(document.createElement(tag), props, filhos);

  // Medidas da planta, em unidades do desenho. Janelas no alto; quadros e portas embaixo.
  const LARGURA = 376, ALTURA = 480, PAREDE = 6;
  const LUGARES = 7;
  const PC = { largura: 40, altura: 34, passo: 40, topo: 44 };
  // Onde começa o quadrinho em cada bancada e de que lado fica a cadeira (1 = à direita, -1 = à esquerda).
  const BANCADAS = { A: { x: 18, cadeira: 1 }, B: { x: 142, cadeira: -1 }, C: { x: 194, cadeira: 1 }, D: { x: 318, cadeira: -1 } };
  const MESA = { x: 218, y: 362, largura: 88, altura: 50 };
  // O projetor fica no teto, sobre o corredor entre as bancadas A e B.
  const PROJETOR = { x: 100, y: 181 };
  const yDoLugar = (lugar) => PC.topo + (lugar - 1) * PC.passo;

  function posicao(m) {
    if (m.bancada === 'P') return { x: MESA.x + 8, y: MESA.y + 8 };
    const b = BANCADAS[m.bancada];
    return b && m.lugar >= 1 && m.lugar <= LUGARES ? { x: b.x, y: yDoLugar(m.lugar) } : null;
  }

  const doProfessor = (m) => m.bancada === 'P';
  const parada = (m) => m.situacao === 'manutencao';
  const titulo = (m) => (doProfessor(m) ? 'Computador do professor' : `Computador ${m.numero}`);
  // Cada computador leva o nome de alguém que fez história com dados; a ligação é pelo número.
  const nomes = window.LAB_HOMENAGEADOS || {};
  const homenagem = (m) => nomes[m.numero] || null;
  // Situação e configuração só aparecem quando os dados as trazem: antes do inventário, o mapa mostra só o lugar e o nome.
  const situacao = (m) => (!m.situacao ? null : parada(m) ? 'Em manutenção' : 'Funcionando');
  const onde = (m) => (doProfessor(m) ? 'Mesa do professor' : `Bancada ${m.bancada}`);
  const DADOS = [['Processador', 'processador'], ['Memória', 'memoria'], ['Armazenamento', 'disco'], ['Sistemas', 'sistema']];
  const falado = (m) => [[titulo(m), homenagem(m)?.nome, doProfessor(m) ? null : onde(m), m.nome].filter(Boolean).join(', '), situacao(m), ...DADOS.map(([, campo]) => m[campo])].filter(Boolean).join('. ') + '.';

  /* ---------- Os retratos ---------- */

  const iniciais = (nome) => { const partes = nome.split(/\s+/).filter(Boolean); return (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase(); };

  /** O rosto de quem dá nome ao computador, em dois tons de azul; sem foto de uso livre, as iniciais. */
  function retrato(m) {
    const quem = homenagem(m), foto = quem && quem.foto;
    const caixa = h('span', { class: 'retrato', 'aria-hidden': 'true' });
    const semFoto = () => { caixa.classList.add('sem-foto'); caixa.textContent = quem ? iniciais(quem.nome) : String(m.numero); };
    if (!foto) { semFoto(); return caixa; }
    const img = h('img', { src: foto.src, alt: '', loading: 'lazy', decoding: 'async' });
    if (foto.recorte) {
      // Uma foto que não veio recortada é ampliada e deslocada até o quadrado do rosto ocupar o círculo.
      const [x, y, lado] = foto.recorte;
      img.className = 'recortada';
      img.style.cssText = `width:${100 / lado}%;left:${-100 * x / lado}%;top:${-100 * y * foto.proporcao / lado}%`;
    }
    // Fotos muito escuras ou muito claras pedem um ajuste, para o rosto não se perder nos dois tons.
    if (foto.luz) img.style.setProperty('--luz', foto.luz);
    if (foto.contraste) img.style.setProperty('--contraste', foto.contraste);
    img.addEventListener('error', semFoto);
    caixa.append(img);
    return caixa;
  }

  /** País e época, que só se separam na vírgula quando a linha não comporta os dois. */
  function origem(quem) {
    const corte = quem.origem.lastIndexOf(', ');
    if (corte < 0) return h('span', {}, quem.origem);
    return h('span', {}, h('span', {}, quem.origem.slice(0, corte + 1)), ' ', h('span', {}, quem.origem.slice(corte + 2)));
  }

  const SIGLAS = { 'inglês': 'en', 'português': 'pt', 'espanhol': 'es' };

  /** O link para a página da pessoa na Wikipédia (em inglês, salvo quando só existe em outra língua). */
  function wikipedia(quem, classe, texto) {
    if (!quem || !quem.wikipedia) return null;
    const lingua = quem.wikipediaEm || 'inglês';
    return h('a', { class: classe, href: quem.wikipedia, target: '_blank', rel: 'noopener', hreflang: SIGLAS[lingua] || 'en', 'aria-label': `${quem.nome} na Wikipédia em ${lingua} (abre em outra aba)` },
      texto(lingua), h('span', { 'aria-hidden': 'true' }, ' ↗'));
  }

  /** O link para outra página boa sobre a pessoa: um perfil, um obituário, o lugar onde trabalhou. */
  function pagina(quem, classe, texto) {
    const p = quem && quem.pagina;
    if (!p) return null;
    return h('a', { class: classe, href: p.url, target: '_blank', rel: 'noopener', hreflang: SIGLAS[p.lingua] || 'en', 'aria-label': `${quem.nome}: ${p.texto}, em ${p.lingua} (abre em outra aba)` },
      texto(p), h('span', { 'aria-hidden': 'true' }, '\u00a0↗'));
  }

  /* ---------- A sala ---------- */

  function sala() {
    const fundo = PAREDE, larguraUtil = LARGURA - 2 * PAREDE, baixo = ALTURA - PAREDE;
    const rotulo = (x, y, texto) => s('text', { x, y, class: 'sala-rotulo' }, texto.toUpperCase());
    const porta = (dobradica, sentido) => {
      const vao = 34, x2 = dobradica + sentido * vao;
      return [
        s('line', { x1: dobradica, y1: baixo, x2, y2: baixo, class: 'sala-vao' }),
        s('path', { d: `M${dobradica} ${baixo - vao}A${vao} ${vao} 0 0 ${sentido > 0 ? 1 : 0} ${x2} ${baixo}`, class: 'sala-arco' }),
        s('line', { x1: dobradica, y1: baixo, x2: dobradica, y2: baixo - vao, class: 'sala-porta' }),
        rotulo(dobradica + sentido * vao / 2, baixo - vao - 10, 'Porta'),
      ];
    };
    const moveis = [];
    for (const b of Object.values(BANCADAS)) {
      moveis.push(s('rect', { x: b.x - 4, y: PC.topo - 4, width: PC.largura + 8, height: (LUGARES - 1) * PC.passo + PC.altura + 8, rx: 12, class: 'sala-bancada' }));
      for (let lugar = 1; lugar <= LUGARES; lugar++) {
        moveis.push(s('rect', { x: b.cadeira > 0 ? b.x + PC.largura + 9 : b.x - 20, y: yDoLugar(lugar) + 9, width: 11, height: 16, rx: 5, class: 'sala-cadeira' }));
      }
    }
    return s('g', { 'aria-hidden': 'true' },
      s('defs', {}, s('pattern', { id: 'sala-pontos', width: 16, height: 16, patternUnits: 'userSpaceOnUse' },
        s('circle', { cx: 8, cy: 8, r: 1.1, class: 'sala-ponto' }))),
      s('rect', { x: fundo, y: fundo, width: larguraUtil, height: ALTURA - 2 * PAREDE, rx: 18, class: 'sala-piso' }),
      s('rect', { x: fundo, y: fundo, width: larguraUtil, height: ALTURA - 2 * PAREDE, rx: 18, fill: 'url(#sala-pontos)' }),
      ...[62, 153, 244].map((x) => s('line', { x1: x, y1: fundo, x2: x + 70, y2: fundo, class: 'sala-janela' })),
      rotulo(LARGURA / 2, 30, 'Janelas'),
      ...moveis,
      s('line', { x1: LARGURA / 2, y1: PC.topo + 6, x2: LARGURA / 2, y2: yDoLugar(LUGARES) + PC.altura - 6, class: 'sala-divisoria' }),
      s('rect', { x: MESA.x, y: MESA.y, width: MESA.largura, height: MESA.altura, rx: 12, class: 'sala-bancada sala-mesa' }),
      s('rect', { x: MESA.x + 20, y: MESA.y + MESA.altura + 6, width: 16, height: 11, rx: 5, class: 'sala-cadeira' }),
      rotulo(MESA.x + MESA.largura / 2, MESA.y - 9, 'Professor'),
      s('rect', { x: PROJETOR.x - 14, y: PROJETOR.y - 10, width: 28, height: 20, rx: 7, class: 'sala-projetor' }),
      s('circle', { cx: PROJETOR.x, cy: PROJETOR.y, r: 4.5, class: 'sala-lente' }),
      rotulo(PROJETOR.x, PROJETOR.y + 26, 'Projetor'),
      s('line', { x1: 92, y1: baixo, x2: 206, y2: baixo, class: 'sala-quadro' }),
      rotulo(149, baixo - 14, 'Quadros'),
      ...porta(36, 1), ...porta(LARGURA - 36, -1));
  }

  /* ---------- Os computadores e a ficha ---------- */

  const ficha = h('div', { class: 'ficha', id: 'mapa-ficha' });
  const quadrinhos = [];
  const itens = new Map(); // quadrinho → o cartão dele na galeria de nomes
  let aberta = null; // { m, g, fixa }: a ficha fixa só sai com um clique fora, no ×, ou com Esc
  let calado = false; // ao devolver o foco a um computador depois de fechar, a ficha não reabre

  function conteudoDaFicha(m, fixa) {
    const quem = homenagem(m), dadosDaMaquina = DADOS.filter(([, campo]) => m[campo]);
    return [
      h('div', { class: 'ficha-topo' },
        h('span', { class: 'ficha-rosto' }, retrato(m), h('span', { class: 'ficha-numero' + (parada(m) ? ' parada' : ''), 'aria-hidden': 'true' }, String(m.numero))),
        h('p', { class: 'ficha-nome' }, h('strong', {}, quem ? quem.nome : titulo(m)), h('span', {}, [onde(m), quem && !doProfessor(m) ? `nº\u00a0${m.numero}` : null, m.nome].filter(Boolean).join(' · '))),
        fixa && h('button', { type: 'button', class: 'fechar', 'aria-label': 'Fechar' }, '×')),
      quem && h('p', { class: 'ficha-homenagem' }, h('span', {}, quem.origem), quem.feito),
      // Só a ficha fixa pega cliques: é nela que o link aparece.
      fixa && wikipedia(quem, 'ficha-wiki', (lingua) => `Ler na Wikipédia (em ${lingua})`),
      fixa && pagina(quem, 'ficha-wiki', (p) => p.texto + (p.lingua === 'português' ? '' : ` (em ${p.lingua})`)),
      situacao(m) && h('p', { class: 'ficha-situacao' + (parada(m) ? ' parada' : '') }, situacao(m), parada(m) && m.aviso ? h('span', {}, m.aviso) : null),
      dadosDaMaquina.length > 0 && h('ul', { class: 'ficha-dados' }, ...dadosDaMaquina.map(([nome, campo]) => h('li', {}, h('span', {}, nome), h('strong', {}, m[campo])))),
      fixa && h('a', { class: 'leve ficha-avisar', href: '#fale' }, 'Avisar um problema'),
    ];
  }

  const fimDoTopo = () => Math.max(document.querySelector('.topo')?.getBoundingClientRect().bottom || 0, 0);

  function posicionar() {
    if (!aberta) return;
    const base = palco.getBoundingClientRect(), r = aberta.g.querySelector('.pc-caixa').getBoundingClientRect();
    const largura = ficha.offsetWidth, altura = ficha.offsetHeight, folga = 14, margem = 8;
    const centro = r.left + r.width / 2 - base.left;
    const esquerda = Math.max(margem, Math.min(centro - largura / 2, base.width - largura - margem));
    // Acima do computador quando cabe na tela (descontado o topo fixo da página); senão, abaixo.
    const acima = altura + folga <= r.top - fimDoTopo() || r.top - fimDoTopo() > innerHeight - r.bottom;
    ficha.classList.toggle('abaixo', !acima);
    ficha.style.left = `${esquerda}px`;
    ficha.style.top = `${(acima ? r.top - altura - folga : r.bottom + folga) - base.top}px`;
    ficha.style.setProperty('--seta', `${Math.max(18, Math.min(centro - esquerda, largura - 18))}px`);
  }

  /** O computador da ficha aberta fica aceso na planta e na lista de nomes. */
  function marcar(g, sim) {
    g.classList.toggle('aberto', sim);
    itens.get(g)?.classList.toggle('ativo', sim);
  }

  function abrir(m, g, fixa) {
    if (aberta) marcar(aberta.g, false);
    aberta = { m, g, fixa };
    marcar(g, true);
    ficha.replaceChildren(...conteudoDaFicha(m, fixa).filter(Boolean));
    ficha.classList.toggle('fixa', fixa);
    ficha.classList.add('visivel');
    posicionar();
    if (fixa) trazerParaATela();
  }

  /** Rola a página só o que falta para a ficha fixa e o computador dela caberem inteiros na tela. */
  function trazerParaATela() {
    const r = aberta.g.getBoundingClientRect(), f = ficha.getBoundingClientRect(), margem = 12;
    const sobra = Math.min(r.top, f.top) - fimDoTopo() - margem; // negativo: algo ficou acima da tela
    const falta = Math.max(r.bottom, f.bottom) - innerHeight + margem; // positivo: algo ficou abaixo
    let passo = sobra < 0 ? sobra : Math.min(Math.max(falta, 0), sobra);
    if (sobra < 0) {
      // Subindo, mostra também o começo da planta, se couber: assim se vê onde o computador fica na sala.
      const folgaEmbaixo = innerHeight - margem - (Math.max(r.bottom, f.bottom) - passo);
      const ateAPlanta = Math.min(r.top, f.top) - palco.getBoundingClientRect().top;
      passo -= Math.max(0, Math.min(folgaEmbaixo, ateAPlanta));
    }
    if (!passo) return;
    scrollBy({ top: passo });
    setTimeout(posicionar, 700); // para os navegadores que não avisam o fim da rolagem
  }

  function fechar() {
    if (!aberta) return;
    marcar(aberta.g, false);
    aberta = null;
    ficha.classList.remove('visivel', 'fixa');
    // Fechada a ficha, o endereço deixa de apontar para o computador: o mesmo link volta a abri-la.
    if (ENDERECO.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  }

  /* ---------- O endereço de cada computador ---------- */

  // labcdeufu.github.io/#pc-21 abre a ficha do computador 21 (#pc-P, a do professor).
  // É o endereço do QR code das etiquetas coladas nas máquinas.
  const ENDERECO = /^#pc-(\d+|p)$/i;

  function abrirDoEndereco() {
    const achado = ENDERECO.exec(location.hash);
    const q = achado && quadrinhos.find((x) => String(x.m.numero).toUpperCase() === achado[1].toUpperCase());
    if (!q) return;
    foco(q.g);
    abrir(q.m, q.g, true);
    // Quem chega pelo QR abre a página do zero: a agenda carrega em seguida e empurra o mapa para baixo.
    // Enquanto a pessoa não mexe na página, a ficha é trazida de volta à tela.
    const seguir = new ResizeObserver(() => { if (aberta && aberta.g === q.g) { posicionar(); trazerParaATela(); } });
    const GESTOS = ['pointerdown', 'wheel', 'keydown', 'touchstart'];
    const parar = () => { seguir.disconnect(); GESTOS.forEach((gesto) => removeEventListener(gesto, parar)); };
    seguir.observe(document.body);
    GESTOS.forEach((gesto) => addEventListener(gesto, parar, { passive: true }));
    setTimeout(parar, 20000);
  }

  /** Leva ao formulário "Fale com o laboratório" já dizendo de qual computador se trata. */
  function avisar(m) {
    const form = document.querySelector('#mensagem form');
    fechar();
    if (!form) return; // sem o formulário, o link leva à seção, que mostra o e-mail do laboratório
    const problema = form.querySelector('input[name="tipo"][value="problema"]');
    if (problema) problema.checked = true;
    const texto = form.elements.texto;
    const comeco = `${titulo(m)} (${homenagem(m)?.nome || m.nome || onde(m)}): `;
    if (texto && (!texto.value.trim() || /^Computador [^:]*\([^)]*\): $/.test(texto.value))) texto.value = comeco;
    // Com mouse, o cursor já fica no fim da frase. Espera o link levar à seção, que tira o foco de onde estiver.
    if (texto && matchMedia('(pointer: fine)').matches) {
      setTimeout(() => {
        texto.focus({ preventScroll: true });
        texto.setSelectionRange(texto.value.length, texto.value.length);
      }, 60);
    }
  }

  function vizinho(g, tecla) {
    const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[tecla];
    const de = quadrinhos.find((q) => q.g === g).centro;
    let melhor = null, menor = Infinity;
    for (const q of quadrinhos) {
      const ax = q.centro.x - de.x, ay = q.centro.y - de.y;
      const frente = ax * dx + ay * dy, lado = Math.abs(ax * dy) + Math.abs(ay * dx);
      if (frente <= 1) continue;
      const custo = frente + 3 * lado;
      if (custo < menor) { menor = custo; melhor = q.g; }
    }
    return melhor;
  }

  function quadrinho(m, p) {
    const g = s('g', { class: 'pc' + (parada(m) ? ' manutencao' : ''), role: 'button', tabindex: '-1', 'aria-label': falado(m) },
      s('rect', { x: p.x, y: p.y, width: PC.largura, height: PC.altura, rx: 9, class: 'pc-caixa' }),
      s('text', { x: p.x + PC.largura / 2, y: p.y + PC.altura / 2, dy: '.36em' }, String(m.numero)));
    const alternar = () => (aberta && aberta.fixa && aberta.g === g ? fechar() : abrir(m, g, true));
    g.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !(aberta && aberta.fixa)) abrir(m, g, false); });
    g.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && aberta && !aberta.fixa) fechar(); });
    g.addEventListener('focus', () => { if (!calado && !(aberta && aberta.fixa) && g.matches(':focus-visible')) abrir(m, g, false); });
    g.addEventListener('blur', () => { if (aberta && !aberta.fixa) fechar(); });
    g.addEventListener('click', () => { foco(g); alternar(); });
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(); }
      else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        const outro = vizinho(g, e.key);
        if (outro) { fechar(); foco(outro); outro.focus(); }
      }
    });
    quadrinhos.push({ g, m, centro: { x: p.x + PC.largura / 2, y: p.y + PC.altura / 2 } });
    return g;
  }

  function devolverFoco(g, semRolar = false) {
    calado = true;
    g.focus({ preventScroll: semRolar });
    calado = false;
  }

  /* ---------- A lista de nomes ---------- */

  // A galeria repete a ordem da sala, bancada por bancada, e conversa com a planta:
  // passar o mouse em uma pessoa acende o computador dela; clicar abre a ficha dele.
  // O cartão inteiro responde ao clique (o botão do nome se estende por ele); o link da Wikipédia fica por cima.
  function itemDaLista(q) {
    const quem = homenagem(q.m);
    const botao = h('button', { type: 'button', class: 'mapa-nome', 'aria-label': `${titulo(q.m)}: ${quem.nome}` }, quem.nome);
    const cartao = h('div', { class: 'mapa-pessoa' + (parada(q.m) ? ' parada' : '') },
      h('span', { class: 'mapa-rosto' }, retrato(q.m), h('span', { class: 'mapa-numero', 'aria-hidden': 'true' }, String(q.m.numero))),
      botao,
      h('p', { class: 'mapa-pessoa-linha' }, origem(quem), wikipedia(quem, 'mapa-wiki', (lingua) => (lingua === 'inglês' ? 'Wikipedia' : `Wikipédia (${SIGLAS[lingua] || lingua})`)), pagina(quem, 'mapa-wiki mapa-pagina', (p) => p.nome)));
    const acender = (sim) => q.g.classList.toggle('realce', sim);
    cartao.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') acender(true); });
    cartao.addEventListener('pointerleave', () => acender(false));
    botao.addEventListener('focus', () => acender(botao.matches(':focus-visible')));
    botao.addEventListener('blur', () => acender(false));
    botao.addEventListener('click', () => {
      foco(q.g);
      abrir(q.m, q.g, true); // se a planta não está à vista (a galeria fica abaixo dela), a página vai até lá
      devolverFoco(q.g, true); // dali, o Tab entra na ficha e o Esc a fecha
    });
    itens.set(q.g, cartao);
    return cartao;
  }

  const LICENCAS = {
    'CC0': 'https://creativecommons.org/publicdomain/zero/1.0/',
    'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
    'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
    'CC BY-SA 2.0': 'https://creativecommons.org/licenses/by-sa/2.0/',
  };

  /** De quem é cada foto e sob qual licença: as licenças pedem o crédito, e é justo dá-lo a todas. */
  function creditos(comNome) {
    const comFoto = comNome.filter((q) => homenagem(q.m).foto);
    if (!comFoto.length) return null;
    const fora = (href, texto) => h('a', { href, target: '_blank', rel: 'noopener' }, texto);
    return h('details', { class: 'mapa-creditos' },
      h('summary', {}, 'Créditos das fotos'),
      h('p', {}, 'Parte dos retratos é de uso livre e vem quase toda do Wikimedia Commons. Os demais são reproduzidos como homenagem, sem fim comercial, com o crédito de quem os fez ou publicou. Todos foram recortados, reduzidos e são exibidos em dois tons de azul.'
        + (comNome.some((q) => !homenagem(q.m).foto) ? ' Quem aparece só com as iniciais ainda não tem retrato.' : '')),
      h('p', {}, 'Se você tem os direitos de alguma destas fotos e prefere que ela saia, ou tem um retrato melhor para oferecer, escreva para ', h('a', { href: 'mailto:lab.cde@ime.ufu.br' }, 'lab.cde@ime.ufu.br'), '.'),
      h('ul', {}, ...comFoto.map((q) => {
        const quem = homenagem(q.m), foto = quem.foto;
        return h('li', {}, h('strong', {}, quem.nome), `: ${foto.autor}. `, LICENCAS[foto.licenca] ? fora(LICENCAS[foto.licenca], foto.licenca) : foto.licenca[0].toUpperCase() + foto.licenca.slice(1), '. ', fora(foto.fonte, foto.fonte.includes('commons.wikimedia.org') ? 'Arquivo original' : 'Página de origem'), '.');
      })));
  }

  function listaDeNomes() {
    const lista = document.getElementById('mapa-nomes');
    const comNome = quadrinhos.filter((q) => homenagem(q.m));
    if (!lista || !comNome.length) return;
    const daBancada = (letra) => comNome.filter((q) => q.m.bancada === letra).sort((a, b) => a.m.lugar - b.m.lugar);
    const professor = comNome.filter((q) => doProfessor(q.m));
    lista.replaceChildren(
      h('div', { class: 'mapa-nomes-topo' },
        h('div', {},
          h('h3', {}, 'Quem dá nome a cada computador'),
          h('p', { class: 'mapa-nomes-nota' }, 'Escolha uma pessoa para ver o computador dela na planta. Os links levam à Wikipédia em inglês e a outras páginas sobre a pessoa.')),
        professor.length ? h('div', { class: 'mapa-professor' }, h('p', {}, 'Mesa do professor'), ...professor.map(itemDaLista)) : null),
      h('div', { class: 'mapa-bancadas' }, ...Object.keys(BANCADAS).filter((letra) => daBancada(letra).length).map((letra) =>
        h('div', { class: 'mapa-bancada' },
          h('p', { id: `mapa-bancada-${letra}` }, `Bancada ${letra}`),
          h('ol', { 'aria-labelledby': `mapa-bancada-${letra}` }, ...daBancada(letra).map((q) => h('li', {}, itemDaLista(q))))))),
      creditos(comNome) || '');
    lista.hidden = false;
  }

  /** Só um quadrinho entra na ordem do Tab; dentro do mapa, anda-se com as setas. */
  function foco(g) {
    for (const q of quadrinhos) q.g.setAttribute('tabindex', q.g === g ? '0' : '-1');
  }

  /* ---------- Início ---------- */

  const desenho = s('svg', { viewBox: `0 0 ${LARGURA} ${ALTURA}`, role: 'group', 'aria-label': 'Planta do laboratório vista de cima: janelas no alto, quadros e portas embaixo. Use as setas para andar entre os computadores.' },
    sala(),
    ...dados.maquinas.map((m) => { const p = posicao(m); return p && quadrinho(m, p); }).filter(Boolean));
  palco.replaceChildren(desenho, ficha);
  if (quadrinhos.length) foco(quadrinhos[0].g);
  listaDeNomes();

  ficha.addEventListener('click', (e) => {
    if (!aberta) return;
    if (e.target.closest('.fechar')) { const g = aberta.g; fechar(); devolverFoco(g); }
    else if (e.target.closest('.ficha-avisar')) avisar(aberta.m);
  });
  document.addEventListener('pointerdown', (e) => {
    if (aberta && aberta.fixa && !ficha.contains(e.target) && !e.target.closest?.('.pc')) fechar();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !aberta) return;
    const { g, fixa } = aberta;
    fechar();
    if (fixa) devolverFoco(g);
  });
  addEventListener('resize', posicionar);
  addEventListener('scrollend', posicionar); // depois de rolar, a ficha escolhe de novo o lado em que cabe
  addEventListener('hashchange', abrirDoEndereco);
  abrirDoEndereco();

  const daTurma = dados.maquinas.filter((m) => !doProfessor(m) && posicao(m));
  const comSituacao = daTurma.some((m) => m.situacao);
  const numero = (valor, legenda) => h('li', {}, h('strong', {}, String(valor)), h('span', {}, legenda));
  document.getElementById('mapa-numeros')?.replaceChildren(
    numero(daTurma.length, 'computadores para a turma'),
    comSituacao ? numero(daTurma.filter((m) => !parada(m)).length, 'funcionando') : numero(new Set(daTurma.map((m) => m.bancada)).size, 'bancadas'));
  const legenda = document.getElementById('mapa-legenda');
  if (legenda) legenda.hidden = !comSituacao;
  const provisorio = document.getElementById('mapa-provisorio');
  if (provisorio) provisorio.hidden = !dados.provisorio;
})();
