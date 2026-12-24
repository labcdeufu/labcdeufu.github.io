// Confere a parte da ferramenta do inventário (ferramentas/gerar-maquinas.mjs) que lê a coleta completa dos
// computadores: o resumo dos programas vai para js/maquinas.js, os dados reservados ficam de fora e, sem
// coletas, o arquivo sai como sempre saiu.
// Todos os dados daqui são inventados e ficam em pastas temporárias: js/maquinas.js nunca é regravado.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const raiz = path.join(__dirname, '..');
const ferramenta = path.join(raiz, 'ferramentas', 'gerar-maquinas.mjs');
const kit = path.join(raiz, '..', 'inventario-maquinas');

const COLUNAS = 'data;numero;bancada;lugar;patrimonio;nome;fabricante;modelo;serie;processador;nucleos;threads;memoria_gb;disco;video;sistema;outro_sistema;mac;observacao;coletado_em';
const CABECALHOS = {
  'coleta.csv': 'campo;valor',
  'maquina.csv': 'secao;item;campo;valor',
  'programas.csv': 'origem;nome;versao;fabricante;id',
  'ferramentas.csv': 'ferramenta;versao;caminho;detalhe',
  'pacotes-r.csv': 'instalacao;pacote;versao;prioridade',
  'pacotes-python.csv': 'instalacao;gerenciador;pacote;versao',
};
/** Um CSV como o dos scripts: marca de UTF-8, ponto e vírgula, tudo entre aspas. */
const csv = (colunas, linhas) => '\uFEFF' + [colunas, ...linhas.map((campos) => colunas.split(';').map((c) => `"${String(campos[c] ?? '').replace(/"/g, '""')}"`).join(';'))].join('\n') + '\n';

// O inventário de três computadores: o A1 nos dois sistemas, o A2 registrado antes no lugar errado (B5)
// e a mesa do professor.
const base = { fabricante: 'Dell Inc.', modelo: 'OptiPlex 7010', processador: 'Intel(R) Core(TM) i5-13500 CPU @ 2.50GHz', nucleos: '14', threads: '20', memoria_gb: '16', disco: 'SSD NVMe de 512 GB (PM9A1 NVMe Samsung)', video: 'Intel(R) UHD Graphics 770' };
const um = { ...base, numero: '1', bancada: 'A', lugar: '1', nome: 'labcde-01', mac: 'AA:BB:CC:00:00:01' };
const dois = { ...base, numero: '2', nome: 'labcde-02', serie: 'SERIE-DOIS', mac: 'AA:BB:CC:00:00:02', sistema: 'Microsoft Windows 11 Pro 24H2', outro_sistema: 'Linux (partição encontrada)', coletado_em: 'Windows' };
const INVENTARIO = csv(COLUNAS, [
  { ...um, data: '2026-12-24 09:00', patrimonio: '900001', serie: 'SERIE-UM', sistema: 'Microsoft Windows 11 Pro 24H2', outro_sistema: 'Linux (partição encontrada)', observacao: 'monitor piscando', coletado_em: 'Windows' },
  { ...um, data: '2026-12-24 09:20', sistema: 'Ubuntu 24.04.1 LTS', outro_sistema: 'Windows (partição NTFS encontrada)', coletado_em: 'Linux' },
  { ...dois, data: '2026-12-24 09:30', bancada: 'B', lugar: '5' },
  { ...dois, data: '2026-12-24 09:40', bancada: 'A', lugar: '2' },
  { ...base, data: '2026-12-24 10:00', numero: '', bancada: 'P', lugar: '', nome: 'labcde-prof', serie: 'SERIE-PROF', mac: 'AA:BB:CC:00:00:99', sistema: 'Microsoft Windows 11 Pro 24H2', outro_sistema: 'Linux não encontrado', coletado_em: 'Windows' },
]);

// O que a ferramenta gravava para esse inventário antes de existir a coleta completa (texto gerado pela
// versão anterior). Sem coletas, tem de continuar saindo exatamente isto.
const ANTES = `// Computadores do laboratório, para o mapa da sala (js/mapa.js).
//
// Gerado por ferramentas/gerar-maquinas.mjs a partir do inventário feito na sala.
// Para marcar um computador como parado, troque aqui a situacao dele para 'manutencao' e escreva o
// motivo em "aviso"; a ferramenta mantém essa marca quando o arquivo é gerado de novo.
//
// Cada máquina tem:
//   numero    o que aparece no quadrinho do mapa (e na etiqueta da máquina)
//   nome      nome da máquina na rede
//   bancada   A, B, C ou D, da esquerda para a direita de quem olha dos quadros para as janelas;
//             P é a mesa do professor
//   lugar     1 em diante, contando a partir das janelas (a mesa do professor não tem lugar)
//   situacao  'ok' ou 'manutencao'; em manutenção, "aviso" diz o que houve
//   modelo, processador, memoria, disco, sistema   a configuração
window.LAB_MAQUINAS = {
  provisorio: false,
  maquinas: [
    { numero: 1, nome: 'labcde-01', bancada: 'A', lugar: 1, situacao: 'ok', modelo: 'Dell OptiPlex 7010', processador: 'Intel Core i5-13500', memoria: '16 GB', disco: 'SSD NVMe de 512 GB', sistema: 'Windows 11 e Ubuntu 24.04' },
    { numero: 2, nome: 'labcde-02', bancada: 'A', lugar: 2, situacao: 'ok', modelo: 'Dell OptiPlex 7010', processador: 'Intel Core i5-13500', memoria: '16 GB', disco: 'SSD NVMe de 512 GB', sistema: 'Windows 11 e Linux' },
    { numero: 'P', nome: 'labcde-prof', bancada: 'P', situacao: 'ok', modelo: 'Dell OptiPlex 7010', processador: 'Intel Core i5-13500', memoria: '16 GB', disco: 'SSD NVMe de 512 GB', sistema: 'Windows 11' },
  ],
};
`;

// O que não pode aparecer no site: série, patrimônio, rede, contas, caminhos, observações.
const RESERVADOS = ['SERIE', '900001', 'AA:BB', '10.14.3.27', 'fulano', 'Users', 'home', 'monitor piscando', 'CHAVE', 'Segredo', 'Qualquer', 'ggplot2', 'numpy', 'saiu assim'];

/** Uma pasta temporária com o inventário, apagada no fim do teste. */
function pastaDoInventario(t) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'labcde-inventario-'));
  t.after(() => fs.rmSync(pasta, { recursive: true, force: true }));
  fs.writeFileSync(path.join(pasta, 'inventario.csv'), INVENTARIO);
  return pasta;
}

/**
 * Grava uma coleta inventada com os seis arquivos que os scripts gravam. Sem data, o coleta.csv fica só com
 * o cabeçalho, como em uma coleta interrompida. ferramentas: [nome, versão, caminho, detalhe].
 */
function gravarColeta(pasta, nome, { data = '', ferramentas = [], avisos = [] } = {}) {
  const dir = path.join(pasta, 'coletas', nome);
  fs.mkdirSync(dir, { recursive: true });
  const gravar = (arquivo, linhas) => fs.writeFileSync(path.join(dir, arquivo), csv(CABECALHOS[arquivo], linhas));
  const resumo = data ? [['data', data], ['sistema', nome.endsWith('-linux') ? 'Linux' : 'Windows'], ['versao_do_kit', '2'], ['administrador', 'não'], ...avisos.map((a) => ['aviso', a])] : [];
  gravar('coleta.csv', resumo.map(([campo, valor]) => ({ campo, valor })));
  gravar('ferramentas.csv', ferramentas.map(([f, versao = '', caminho = '', detalhe = '']) => ({ ferramenta: f, versao, caminho, detalhe })));
  // Os arquivos que a ferramenta não lê: tudo o que há neles é reservado.
  gravar('maquina.csv', [
    { secao: 'identificacao', item: '', campo: 'serie', valor: 'SERIE-RESERVADA' },
    { secao: 'rede', item: 'Ethernet', campo: 'mac', valor: 'AA:BB:CC:00:00:01' },
    { secao: 'rede', item: 'Ethernet', campo: 'ip', valor: '10.14.3.27' },
    { secao: 'contas', item: '', campo: 'conta', valor: 'fulano.silva' },
  ]);
  gravar('programas.csv', [{ origem: 'registro-64', nome: 'Programa Qualquer', versao: '1.2.3', fabricante: 'Fabricante Qualquer', id: '{CHAVE-RESERVADA}' }]);
  gravar('pacotes-r.csv', [{ instalacao: 'C:\\Users\\fulano.silva\\R\\bin\\R.exe', pacote: 'ggplot2', versao: '3.5.1', prioridade: '' }]);
  gravar('pacotes-python.csv', [{ instalacao: '/home/fulano.silva/miniconda3/bin/python', gerenciador: 'pip', pacote: 'numpy', versao: '2.0.0' }]);
}

/** As coletas da sala inventada: três que valem, uma de outro registro e uma de um lugar abandonado. */
function gravarColetasDaSala(pasta) {
  gravarColeta(pasta, 'A1-windows', {
    data: '2026-12-24 09:00',
    avisos: ['winget: a lista não veio no formato esperado'],
    ferramentas: [
      ['R', '4.4.1', 'C:\\Program Files\\R\\R-4.4.1\\bin\\R.exe', 'R version 4.4.1 (2024-06-14 ucrt)'],
      ['RStudio', '2024.04.2+764', 'C:\\Program Files\\RStudio\\rstudio.exe', 'versão do arquivo do programa'],
      ['Python', '3.12.3', 'C:\\Users\\fulano.silva\\AppData\\Local\\Programs\\Python\\Python312\\python.exe', ''],
      ['Python', '3.11.9', 'C:\\Users\\fulano.silva\\miniconda3\\python.exe', 'ambiente conda'],
      // O mesmo programa duas vezes na mesma máquina conta uma vez só.
      ['Python', '3.11.9', 'C:\\Users\\fulano.silva\\miniconda3\\envs\\aula\\python.exe', 'ambiente conda'],
      // Com uma versão conhecida, a entrada sem versão não vira linha.
      ['Julia', '', 'C:\\Users\\fulano.silva\\AppData\\Local\\Microsoft\\WindowsApps\\julia.exe', 'atalho do juliaup; não foi aberto'],
      ['Julia', '1.10.4', 'C:\\Users\\fulano.silva\\.julia\\juliaup\\julia-1.10.4\\bin\\julia.exe', 'julia version 1.10.4'],
      ['Git', '2.45.1.windows.1', 'C:\\Program Files\\Git\\cmd\\git.exe', 'git version 2.45.1.windows.1'],
      // Uma "versão" que parece caminho não vai para o site: o programa aparece sem versão.
      ['Java', 'C:\\Users\\fulano.silva\\jdk-21', 'C:\\Users\\fulano.silva\\jdk-21\\bin\\java.exe', 'saiu assim'],
      ['Microsoft Office', '365 Apps para Grandes Empresas (16.0.17628.20110)', 'C:\\Program Files\\Microsoft Office\\root\\Office16\\WINWORD.EXE', ''],
      // Um nome que não está na lista da ferramenta não vai para o site.
      ['Segredo', '1.0', 'C:\\Segredo\\segredo.exe', ''],
    ],
  });
  gravarColeta(pasta, 'A1-linux', {
    data: '2026-12-24 09:20',
    ferramentas: [
      ['R', '4.3.3', '/usr/bin/R', 'R version 4.3.3 (2024-02-29)'],
      ['Python', '3.12.3', '/usr/bin/python3', ''],
      ['pdfLaTeX', 'TeX Live 2023', '/usr/bin/pdflatex', 'pdfTeX 3.141592653-2.6-1.40.25 (TeX Live 2023/Debian)'],
      // Só a coluna da versão é lida: o caminho e o detalhe nunca fazem as vezes dela.
      ['Docker', '', '/usr/bin/docker', 'saiu assim'],
      ['Firefox', '(não respondeu em 30 segundos)', '/home/fulano.silva/bin/firefox', ''],
    ],
  });
  gravarColeta(pasta, 'A2-windows', {
    data: '2026-12-24 09:40',
    ferramentas: [
      ['R', '4.4.1', 'C:\\Program Files\\R\\R-4.4.1\\bin\\R.exe', ''],
      ['RStudio', '2023.12.1+402', 'C:\\Program Files\\RStudio\\rstudio.exe', ''],
      ['Python', '3.12.3', 'C:\\Program Files\\Python312\\python.exe', ''],
      ['Git', '2.45.1.windows.1', 'C:\\Program Files\\Git\\cmd\\git.exe', ''],
    ],
  });
  // A coleta da mesa do professor é de uma rodada anterior à do registro que vale (10:00).
  gravarColeta(pasta, 'P-windows', { data: '2026-12-24 09:59', ferramentas: [['R', '3.6.3']] });
  // A pasta do lugar digitado errado, que ficou para trás.
  gravarColeta(pasta, 'B5-windows', { data: '2026-12-24 09:30', ferramentas: [['R', '3.5.0']] });
}

const PROGRAMAS = {
  windows: {
    maquinas: 2,
    data: '2026-12-24',
    lista: [
      { nome: 'R', versao: '4.4.1', maquinas: 2 },
      { nome: 'RStudio', versao: '2024.04.2+764', maquinas: 1 },
      { nome: 'RStudio', versao: '2023.12.1+402', maquinas: 1 },
      { nome: 'Python', versao: '3.12.3', maquinas: 2 },
      { nome: 'Python', versao: '3.11.9', maquinas: 1 },
      { nome: 'Julia', versao: '1.10.4', maquinas: 1 },
      { nome: 'Git', versao: '2.45.1.windows.1', maquinas: 2 },
      { nome: 'Java', maquinas: 1 },
      { nome: 'Microsoft Office', versao: '365 Apps para Grandes Empresas (16.0.17628.20110)', maquinas: 1 },
    ],
  },
  linux: {
    maquinas: 1,
    data: '2026-12-24',
    lista: [
      { nome: 'R', versao: '4.3.3', maquinas: 1 },
      { nome: 'Python', versao: '3.12.3', maquinas: 1 },
      { nome: 'pdfLaTeX', versao: 'TeX Live 2023', maquinas: 1 },
      { nome: 'Docker', maquinas: 1 },
      { nome: 'Firefox', maquinas: 1 },
    ],
  },
};

/** O que o arquivo gerado deixa em window.LAB_MAQUINAS (por JSON, para comparar com deepEqual). */
function avaliar(texto) {
  const mundo = { window: {} };
  vm.runInNewContext(texto, mundo);
  return JSON.parse(JSON.stringify(mundo.window.LAB_MAQUINAS));
}

test('sem coletas, o arquivo gerado é exatamente o de antes', async (t) => {
  const { lerCsv, montar, escrever, lerColetas } = await import('../ferramentas/gerar-maquinas.mjs');
  const { maquinas, erros, coletas } = montar(lerCsv(INVENTARIO));
  assert.deepEqual(erros, []);
  assert.equal(escrever(maquinas), ANTES);
  assert.equal(escrever(maquinas, null), ANTES);
  assert.equal(escrever(maquinas, {}), ANTES);

  // Para cada máquina, a data do registro que vale em cada sistema: é com ela que a coleta tem de bater.
  assert.deepEqual(coletas, [
    { lugar: 'A1', onde: 'bancada A, lugar 1', windows: '2026-12-24 09:00', linux: '2026-12-24 09:20' },
    { lugar: 'A2', onde: 'bancada A, lugar 2', windows: '2026-12-24 09:40', linux: null },
    { lugar: 'P', onde: 'mesa do professor', windows: '2026-12-24 10:00', linux: null },
  ]);

  // Uma pasta de coletas vazia não muda o arquivo: só avisa o que falta.
  const pasta = pastaDoInventario(t);
  fs.mkdirSync(path.join(pasta, 'coletas'));
  const vazia = lerColetas(path.join(pasta, 'coletas'), coletas);
  assert.equal(vazia.programas, null);
  assert.deepEqual(vazia.avisos, ['Sem coleta completa (ficam fora do resumo dos programas): A1-windows, A2-windows, P-windows, A1-linux.']);
  assert.equal(escrever(maquinas, vazia.programas), ANTES);
  assert.equal(lerColetas(path.join(pasta, 'nao-existe'), coletas).programas, null);
});

test('com as coletas, o resumo dos programas vai para o site e os dados reservados não', async (t) => {
  const { lerCsv, montar, escrever, lerColetas, FERRAMENTAS } = await import('../ferramentas/gerar-maquinas.mjs');
  const pasta = pastaDoInventario(t);
  gravarColetasDaSala(pasta);
  const { maquinas, coletas } = montar(lerCsv(INVENTARIO));
  const { programas, avisos } = lerColetas(path.join(pasta, 'coletas'), coletas);
  assert.deepEqual(programas, PROGRAMAS);

  // O arquivo: as máquinas como antes, mais o resumo. Nada de série, rede, contas, caminhos ou observações.
  const texto = escrever(maquinas, programas);
  for (const reservado of RESERVADOS) assert.ok(!texto.includes(reservado), reservado);
  const dados = avaliar(texto);
  assert.deepEqual(dados, { ...avaliar(ANTES), programas: PROGRAMAS });
  assert.deepEqual(dados.maquinas, JSON.parse(JSON.stringify(maquinas)));
  assert.ok(texto.startsWith(ANTES.slice(0, ANTES.indexOf('window.LAB_MAQUINAS'))), 'o começo do arquivo não muda');

  // Só os nomes da lista vão para o site, e as versões só têm letras, números e pontuação de versão.
  for (const sistema of Object.values(programas)) {
    for (const p of sistema.lista) {
      assert.ok(FERRAMENTAS.includes(p.nome), p.nome);
      assert.doesNotMatch(p.versao || '', /[\\/:@<>&"']/);
    }
  }

  // O que a coordenação precisa conferir aparece nos avisos (que não vão para o site).
  const juntos = avisos.join('\n');
  assert.match(juntos, /não é a do registro mais recente do lugar, e não foi usada: P-windows\./);
  assert.match(juntos, /Pastas de coleta sem registro em uso no inventário, não usadas: B5-windows\./);
  assert.match(juntos, /algum item não pôde ser lido[^\n]*: A1-windows \(1\)\./);
  assert.match(juntos, /fora da lista do site, não usadas: Segredo\./);
  assert.match(juntos, /No Windows, RStudio não está na mesma versão em todas as máquinas: 2024\.04\.2\+764 \(A1\); 2023\.12\.1\+402 \(A2\)\./);
  assert.match(juntos, /No Windows, Julia não foi encontrado em: A2\./);
  assert.doesNotMatch(juntos, /No Windows, R n|No Windows, Git n|Sem coleta completa|interrompida/);
});

test('coleta interrompida, de outro registro ou ausente não é usada, e o arquivo fica como antes', async (t) => {
  const { lerCsv, montar, escrever, lerColetas } = await import('../ferramentas/gerar-maquinas.mjs');
  const pasta = pastaDoInventario(t);
  gravarColeta(pasta, 'A1-windows');                                                                    // parou no meio
  gravarColeta(pasta, 'A2-windows', { data: '2026-12-24 09:30', ferramentas: [['R', '4.4.1']] });      // de antes da correção do lugar
  gravarColeta(pasta, 'P-windows', { data: '2026-12-24 10:00', ferramentas: [['Segredo', '1.0']] });   // vale, mas não traz nada da lista
  const { maquinas, coletas } = montar(lerCsv(INVENTARIO));
  const { programas, avisos } = lerColetas(path.join(pasta, 'coletas'), coletas);
  assert.deepEqual(programas, { windows: { maquinas: 1, data: '2026-12-24', lista: [] } });
  assert.deepEqual(avisos, [
    'Sem coleta completa (ficam fora do resumo dos programas): A1-linux.',
    'Coleta completa interrompida, não usada: A1-windows.',
    'A coleta completa não é a do registro mais recente do lugar, e não foi usada: A2-windows. Para completar, rode o script de novo nesses computadores.',
    'Ferramentas com nome fora da lista do site, não usadas: Segredo.',
  ]);
  assert.deepEqual(avaliar(escrever(maquinas, programas)).programas, { windows: { maquinas: 1, data: '2026-12-24', lista: [] } });

  // Sem nenhuma coleta que valha, não há resumo e o arquivo é o de antes.
  fs.rmSync(path.join(pasta, 'coletas', 'P-windows'), { recursive: true });
  const nada = lerColetas(path.join(pasta, 'coletas'), coletas);
  assert.equal(nada.programas, null);
  assert.equal(escrever(maquinas, nada.programas), ANTES);
});

test('pela linha de comando, a ferramenta acha a pasta coletas ao lado do inventário e grava só na saída pedida', async (t) => {
  const { lerCsv, montar, escrever } = await import('../ferramentas/gerar-maquinas.mjs');
  const { maquinas } = montar(lerCsv(INVENTARIO));
  const rodar = (pasta) => {
    const saida = path.join(pasta, 'saida.js');
    const tela = execFileSync(process.execPath, [ferramenta, path.join(pasta, 'inventario.csv'), saida], { encoding: 'utf8' });
    assert.ok(tela.includes(`Gravado: ${fs.realpathSync(saida)}`) || tela.includes(`Gravado: ${saida}`), tela);
    return { tela, texto: fs.readFileSync(saida, 'utf8') };
  };

  // Sem a pasta coletas: o arquivo de antes, e nenhuma palavra sobre coleta na tela.
  const semColetas = rodar(pastaDoInventario(t));
  assert.equal(semColetas.texto, ANTES);
  assert.doesNotMatch(semColetas.tela, /[Cc]oleta/);

  // Com a pasta: o mesmo arquivo, mais o resumo.
  const pasta = pastaDoInventario(t);
  gravarColetasDaSala(pasta);
  const comColetas = rodar(pasta);
  assert.equal(comColetas.texto, escrever(maquinas, PROGRAMAS));
  assert.match(comColetas.tela, /5 registros lidos, 3 computadores\./);
  assert.match(comColetas.tela, /Coleta completa lida: 2 no Windows e 1 no Linux\./);
  assert.match(comColetas.tela, /não foi usada: P-windows\./);
  for (const reservado of RESERVADOS) assert.ok(!comColetas.texto.includes(reservado), reservado);
});

// O kit do inventário fica fora do site (tem dados reservados); quando está ao lado, confere se os scripts
// e a ferramenta continuam falando a mesma língua.
test('os scripts do kit gravam os arquivos e os nomes que a ferramenta espera', { skip: fs.existsSync(kit) ? false : 'a pasta inventario-maquinas não está ao lado do site' }, async () => {
  const { FERRAMENTAS } = await import('../ferramentas/gerar-maquinas.mjs');
  const bytes = fs.readFileSync(path.join(kit, 'inventario-windows.ps1'));
  const windows = bytes.toString('utf8');
  const linux = fs.readFileSync(path.join(kit, 'inventario-linux.sh'), 'utf8');

  // O PowerShell do Windows só lê os acentos certos com a marca de UTF-8, e o arquivo é CRLF do começo ao fim.
  assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf]);
  assert.ok(windows.endsWith('\r\n') && !/[^\r]\n/.test(windows) && !/\r[^\n]/.test(windows), 'inventario-windows.ps1 tem de ser todo CRLF');
  assert.ok(!linux.includes('\r'), 'inventario-linux.sh não pode ter CR');
  if (process.platform !== 'win32') execFileSync('bash', ['-n', path.join(kit, 'inventario-linux.sh')]);

  // Os dois scripts gravam os mesmos arquivos, com as mesmas colunas.
  for (const [arquivo, colunas] of [['inventario.csv', COLUNAS], ...Object.entries(CABECALHOS)]) {
    for (const [nome, script] of [['inventario-windows.ps1', windows], ['inventario-linux.sh', linux]]) {
      assert.ok(script.includes(arquivo) && script.includes(`'${colunas}'`), `${nome}: ${arquivo} com as colunas ${colunas}`);
    }
  }
  // Cada ferramenta da lista é procurada por pelo menos um dos scripts, com o mesmo nome.
  for (const nome of FERRAMENTAS) assert.ok(windows.includes(`'${nome}'`) || linux.includes(`'${nome}'`), nome);
});
