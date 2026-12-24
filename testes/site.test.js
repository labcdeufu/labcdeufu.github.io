// Confere se o que o site promete na tela é o que o sistema faz.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ler = (arquivo) => fs.readFileSync(path.join(__dirname, '..', arquivo), 'utf8');

test('o prazo de "Manter conectado" mostrado no site é o mesmo do sistema', () => {
  const numero = (texto) => Number(/const DIAS_CONECTADO = (\d+);/.exec(texto)[1]);
  assert.equal(numero(ler('js/app.js')), numero(ler('backend/Code.gs')));
});

test('o formulário de mensagens oferece os mesmos assuntos e vínculos que o sistema aceita, e não leva a sessão', () => {
  const sistema = ler('backend/Code.gs');
  const site = ler('js/app.js');
  const doSistema = (campo) => {
    const lista = new RegExp(campo + ': \\{([^}]*)\\}').exec(/const MENSAGENS = \{[\s\S]*?\n\};/.exec(sistema)[0])[1];
    return [...lista.matchAll(/(\w+): '([^']+)'/g)].map((m) => [m[1], m[2]]);
  };
  const doSite = (grupo) => [...site.matchAll(new RegExp("opcao\\('" + grupo + "', '(\\w+)', '([^']+)'\\)", 'g'))].map((m) => [m[1], m[2]]);
  assert.deepEqual(doSite('tipo'), doSistema('tipos'));
  assert.deepEqual(doSite('vinculo'), doSistema('vinculos'));
  assert.equal(doSite('tipo').length, 3);
  assert.equal(doSite('vinculo').length, 3);
  // Quem está conectado continua anônimo: o pedido sai sem o token da sessão.
  assert.ok(site.includes("api('mensagem', { ...d, token: undefined })"));
  // Enquanto o sistema publicado não recebe mensagens, a página mostra o e-mail do laboratório.
  assert.match(ler('index.html'), /id="mensagem">\s*<p>Escreva para <a href="mailto:lab\.cde@ime\.ufu\.br">/);
});

test('cada computador do mapa tem número e lugar próprios, dentro do que a planta desenha', () => {
  const vm = require('node:vm');
  const mundo = { window: {} };
  vm.runInNewContext(ler('js/maquinas.js'), mundo);
  const { maquinas, provisorio } = mundo.window.LAB_MAQUINAS;
  const planta = ler('js/mapa.js');
  const lugares = Number(/const LUGARES = (\d+);/.exec(planta)[1]);
  const bancadas = [.../const BANCADAS = \{(.*)\};/.exec(planta)[1].matchAll(/(\w): \{/g)].map((m) => m[1]);
  assert.ok(maquinas.length > 0);
  const unicos = (valores) => assert.equal(new Set(valores).size, valores.length);
  unicos(maquinas.map((m) => String(m.numero)));
  unicos(maquinas.map((m) => m.nome).filter(Boolean));
  unicos(maquinas.map((m) => (m.bancada === 'P' ? 'P' : m.bancada + m.lugar)));
  for (const m of maquinas) {
    // Antes do inventário não se sabe a situação nem a configuração de máquina nenhuma, e o site não inventa.
    if (provisorio) assert.deepEqual(Object.keys(m).sort(), m.bancada === 'P' ? ['bancada', 'numero'] : ['bancada', 'lugar', 'numero']);
    else assert.ok(['ok', 'manutencao'].includes(m.situacao), `situação do computador ${m.numero}`);
    if (m.bancada === 'P') continue;
    assert.ok(bancadas.includes(m.bancada), `bancada do computador ${m.numero}`);
    assert.ok(Number.isInteger(m.lugar) && m.lugar >= 1 && m.lugar <= lugares, `lugar do computador ${m.numero}`);
  }
  // Enquanto a sala não foi conferida, a página precisa dizer que a contagem e a numeração são provisórias.
  if (provisorio) assert.match(ler('index.html'), /id="mapa-provisorio" hidden>A contagem e a numeração são provisórias/);
  // A legenda e a situação só aparecem quando os dados trazem a situação de cada máquina.
  assert.match(ler('index.html'), /id="mapa-legenda" aria-label="Legenda" hidden>/);
  assert.match(planta, /legenda\.hidden = !comSituacao/);
});

test('a ferramenta do inventário junta os registros de cada lugar e não leva dados reservados ao site', async () => {
  const vm = require('node:vm');
  const { lerCsv, montar, escrever } = await import('../ferramentas/gerar-maquinas.mjs');
  const colunas = 'data;numero;bancada;lugar;patrimonio;nome;fabricante;modelo;serie;processador;nucleos;threads;memoria_gb;disco;video;sistema;outro_sistema;mac;observacao;coletado_em';
  const linha = (campos) => colunas.split(';').map((c) => `"${String(campos[c] ?? '').replace(/"/g, '""')}"`).join(';');
  const arquivo = (...linhas) => '\uFEFF' + [colunas, ...linhas.map(linha)].join('\n') + '\n';
  const base = { fabricante: 'LENOVO', modelo: 'ThinkCentre M710s (10M8S0XY00)', processador: 'Intel(R) Core(TM) i5-7400 CPU @ 3.00GHz', memoria_gb: '8', disco: 'SSD de 240 GB (KINGSTON SA400S37240G)' };
  const um = { ...base, numero: '1', bancada: 'A', lugar: '1', nome: 'labcde-01', mac: 'AA:AA:AA:AA:AA:01' };
  const dois = { ...base, numero: '2', nome: 'labcde-02', serie: 'SERIE-DOIS', mac: 'AA:AA:AA:AA:AA:02', sistema: 'Microsoft Windows 11 Pro', outro_sistema: 'Linux não encontrado', coletado_em: 'Windows' };
  const csv = arquivo(
    { ...um, data: '2026-12-24 09:00', patrimonio: '900001', serie: 'SERIE-UM', sistema: 'Microsoft Windows 10 Pro 22H2', outro_sistema: 'Linux (partição encontrada)', observacao: 'tecla "A" solta; trocar', coletado_em: 'Windows' },
    // No Linux sem sudo a série vem em branco: a placa de rede liga este registro ao do Windows.
    { ...um, data: '2026-12-24 09:05', sistema: 'Ubuntu 24.04.1 LTS', outro_sistema: 'Windows (partição NTFS encontrada)', coletado_em: 'Linux' },
    // Lugar digitado errado e corrigido em seguida: vale o mais recente.
    { ...dois, data: '2026-12-24 09:10', bancada: 'B', lugar: '5' },
    { ...dois, data: '2026-12-24 09:11', bancada: 'a', lugar: '2' },
  );
  const { maquinas, erros, observacoes } = montar(lerCsv(csv), { anterior: [{ bancada: 'A', lugar: 2, situacao: 'manutencao', aviso: 'Sem fonte.' }] });
  const config = { modelo: 'Lenovo ThinkCentre M710s', processador: 'Intel Core i5-7400', memoria: '8 GB', disco: 'SSD de 240 GB' };
  assert.deepEqual(erros, []);
  assert.deepEqual(maquinas, [
    { numero: 1, nome: 'labcde-01', bancada: 'A', lugar: 1, situacao: 'ok', ...config, sistema: 'Windows 10 e Ubuntu 24.04' },
    { numero: 2, nome: 'labcde-02', bancada: 'A', lugar: 2, situacao: 'manutencao', aviso: 'Sem fonte.', ...config, sistema: 'Windows 11' },
  ]);
  assert.deepEqual(observacoes, ['bancada A, lugar 1: tecla "A" solta; trocar']);

  // O arquivo gerado é o que o mapa lê, e nada de série, rede, patrimônio ou observação vai junto.
  const texto = escrever(maquinas);
  for (const reservado of ['SERIE', 'AA:AA', '900001', 'tecla', '10M8S0XY00', 'KINGSTON']) assert.ok(!texto.includes(reservado), reservado);
  const mundo = { window: {} };
  vm.runInNewContext(texto, mundo);
  assert.equal(mundo.window.LAB_MAQUINAS.provisorio, false);
  assert.deepEqual(JSON.parse(JSON.stringify(mundo.window.LAB_MAQUINAS.maquinas)), maquinas);

  // Sem etiqueta em nenhum computador, a numeração segue a ordem do mapa; com etiqueta só em alguns, a ferramenta para.
  const sem = (bancada, lugar, numero) => ({ ...base, data: '2026-12-24 10:00', numero, bancada, lugar, nome: `pc-${bancada}${lugar}`, serie: `S-${bancada}${lugar}`, coletado_em: 'Windows' });
  const todos = montar(lerCsv(arquivo(sem('B', '1', ''), sem('A', '2', ''), sem('A', '1', ''), sem('P', '', ''))));
  assert.deepEqual(todos.maquinas.map((m) => [m.numero, m.bancada, m.lugar]), [[1, 'A', 1], [2, 'A', 2], [3, 'B', 1], ['P', 'P', undefined]]);
  assert.equal(montar(lerCsv(arquivo(sem('A', '1', '7'), sem('A', '2', '')))).erros.length, 1);
  assert.equal(montar(lerCsv(arquivo(sem('A', '1', '7'), sem('A', '2', '7')))).erros.length, 1);
});

test('cada computador do mapa tem um nome, e cada nome é de um computador que existe', () => {
  const vm = require('node:vm');
  const mundo = { window: {} };
  vm.runInNewContext(ler('js/maquinas.js'), mundo);
  vm.runInNewContext(ler('js/homenageados.js'), mundo);
  const numeros = mundo.window.LAB_MAQUINAS.maquinas.map((m) => String(m.numero));
  const nomes = mundo.window.LAB_HOMENAGEADOS;
  assert.deepEqual(Object.keys(nomes).sort(), [...numeros].sort());
  for (const [numero, quem] of Object.entries(nomes)) {
    for (const campo of ['nome', 'origem', 'feito']) assert.ok(typeof quem[campo] === 'string' && quem[campo].trim(), `${campo} do computador ${numero}`);
    assert.match(quem.feito, /\.$/, `a frase do computador ${numero} termina com ponto`);
  }
  assert.equal(new Set(Object.values(nomes).map((q) => q.nome)).size, numeros.length);
});
