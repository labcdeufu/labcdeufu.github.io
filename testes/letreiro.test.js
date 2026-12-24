// Confere as manchetes do letreiro "Agora no laboratório" contra a agenda que o sistema entrega de verdade.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
require('./google-falso.js');
const raiz = path.join(__dirname, '..');
const ler = (arquivo) => fs.readFileSync(path.join(raiz, arquivo), 'utf8');

const mundo = { window: {} };
vm.runInNewContext(ler('js/letreiro.js'), mundo);
// O resultado nasce em outro contexto do Node: a ida e volta por JSON permite comparar listas com deepEqual.
const manchetes = (agenda, agora) => JSON.parse(JSON.stringify(mundo.window.LAB_LETREIRO.manchetes(agenda, agora)));

/** A agenda como o sistema a devolve em um dado momento (a planilha de exemplo traz 2027/1 e 2027/2). */
function agendaEm(momento) {
  const falso = criarGoogleFalso({ agora: () => new Date(momento), console: { error() {} } });
  return carregarBackend(ler('backend/Code.gs'), falso)({ acao: 'agenda' });
}
const marco = agendaEm('2027-03-01T10:00:00-03:00');
const dia = (agenda, data) => agenda.dias.find((d) => d.data === data);
const selos = (lista) => lista.map((m) => m.selo);
const com = (lista, selo) => lista.find((m) => m.selo === selo);
/** Uma cópia da agenda com outras ocupações em um dia, para os casos que a planilha de exemplo não tem. */
function comOcupacoes(agenda, data, ocupacoes) {
  const copia = JSON.parse(JSON.stringify(agenda));
  dia(copia, data).ocupacoes = ocupacoes;
  return copia;
}

test('com a sala vazia, o letreiro diz até quando ela fica livre e o que vem a seguir', () => {
  // Segunda, 01/03/2027: a única aula do dia é à noite (N1 e N2, das 18:10 às 19:50).
  assert.deepEqual(dia(marco, '2027-03-01').ocupacoes.map((o) => o.periodos), [['N1', 'N2']]);
  const lista = manchetes(marco, '2027-03-01 10:00');
  assert.deepEqual(selos(lista), ['Livre agora', 'A seguir', 'Livre hoje']);
  assert.equal(lista[0].texto, 'Sem aula nem reserva até as 18:10');
  assert.equal(lista[0].tom, 'livre');
  assert.equal(lista[1].texto, '18:10 · Análise de Regressão, com Lúcio');
  // T6 (17:40 a 18:30) encosta na aula das 18:10: não entra nos horários livres.
  assert.equal(lista[2].texto, 'das 10:40 às 12:20, das 13:10 às 17:40 e das 19:50 às 22:30');
});

test('durante a aula, o letreiro diz o que ocupa a sala e até que horas, juntando os horários seguidos', () => {
  for (const hora of ['18:10', '18:59', '19:49']) {
    const lista = manchetes(marco, `2027-03-01 ${hora}`);
    assert.equal(lista[0].selo, 'Ocupado agora');
    assert.equal(lista[0].tom, 'ocupado');
    assert.equal(lista[0].texto, 'Análise de Regressão, com Lúcio, até as 19:50');
    assert.equal(com(lista, 'Próxima aula').texto, 'amanhã, às 20:50 · Análise de Regressão, com Lúcio');
  }
  // Terminada a aula, a sala volta a aparecer como livre.
  assert.equal(manchetes(marco, '2027-03-01 19:50')[0].selo, 'Livre agora');
});

test('o intervalo no meio de uma aula não a interrompe, e o almoço separa duas aulas', () => {
  const agenda = comOcupacoes(marco, '2027-03-03', [
    { tipo: 'reserva', id: 'r1', periodos: ['M3', 'M4'], titulo: 'Amostragem', professor: 'Ana' },
    { tipo: 'aula', periodos: ['M6'], titulo: 'Probabilidade', professor: 'Bia' },
    { tipo: 'aula', periodos: ['T1', 'T2'], titulo: 'Séries Temporais', professor: 'Caio' },
  ]);
  // 09:45 cai no intervalo entre M3 (até 09:40) e M4 (desde 09:50).
  const noIntervalo = manchetes(agenda, '2027-03-03 09:45');
  assert.equal(noIntervalo[0].texto, 'Amostragem, com Ana, até as 10:40');
  assert.equal(com(noIntervalo, 'A seguir').texto, '11:30 · Probabilidade, com Bia');
  assert.equal(com(noIntervalo, 'Hoje').texto, '08:50 Amostragem · 11:30 Probabilidade · 13:10 Séries Temporais');
  // Ao meio-dia e meia, entre a aula da manhã e a da tarde, a sala está livre.
  const noAlmoco = manchetes(agenda, '2027-03-03 12:30');
  assert.equal(noAlmoco[0].texto, 'Sem aula nem reserva até as 13:10');
  assert.equal(com(noAlmoco, 'Livre hoje').texto, 'das 14:50 às 22:30');
});

test('antes da primeira aula e depois da última, o letreiro não diz que a sala está livre', () => {
  assert.equal(manchetes(marco, '2027-03-01 06:30')[0].texto, 'Fora do horário de aulas');
  const tarde = manchetes(marco, '2027-03-01 22:45');
  assert.deepEqual(selos(tarde), ['Agora', 'Próxima aula']);
  assert.equal(tarde[0].texto, 'Fora do horário de aulas');
});

test('em feriado, o letreiro diz o motivo e pula para a próxima aula', () => {
  // 26/03/2027 é Sexta-feira Santa na planilha de exemplo, e o sábado seguinte é recesso.
  const lista = manchetes(marco, '2027-03-26 10:00');
  assert.deepEqual(selos(lista), ['Fechado hoje', 'Próxima aula']);
  assert.equal(lista[0].texto, 'Sexta-feira Santa');
  assert.equal(lista[0].tom, 'fechado');
  assert.match(lista[1].texto, /^segunda, 29\/03, às /);
  // Um fechamento de parte do dia diz até que horas vai.
  const parcial = comOcupacoes(marco, '2027-03-03', [{ tipo: 'bloqueio', periodos: ['T1', 'T2', 'T3'], titulo: 'Manutenção', professor: '' }]);
  assert.equal(manchetes(parcial, '2027-03-03 14:10')[0].selo, 'Fechado agora');
  assert.equal(manchetes(parcial, '2027-03-03 14:10')[0].texto, 'Manutenção, até as 15:40');
});

test('domingo e férias têm manchete própria, com o começo do próximo semestre', () => {
  assert.equal(manchetes(marco, '2027-03-07 10:00')[0].texto, 'Domingo, sem aulas no laboratório');
  const ferias = manchetes(agendaEm('2027-07-10T10:00:00-03:00'), '2027-07-10 10:00');
  assert.deepEqual(selos(ferias).slice(0, 2), ['Agora', 'Próximo semestre']);
  assert.equal(ferias[0].texto, 'Fora do período letivo');
  assert.equal(ferias[1].texto, 'Começa segunda, 02/08/2027');
});

test('uma agenda de outro dia não vira manchete', () => {
  // Guardada no aparelho na semana anterior, a agenda não traz o dia de hoje: melhor calar do que errar.
  const velha = JSON.parse(JSON.stringify(marco));
  velha.dias = velha.dias.filter((d) => d.data !== '2027-03-10');
  assert.deepEqual(manchetes(velha, '2027-03-10 10:00'), []);
  assert.deepEqual(manchetes(null, '2027-03-10 10:00'), []);
  assert.deepEqual(manchetes({ dias: [], periodos: [] }, '2027-03-10 10:00'), []);
});

test('o letreiro só mostra o que a agenda já mostra a qualquer visitante', () => {
  const agenda = comOcupacoes(marco, '2027-03-03', [
    { tipo: 'reserva', id: 'r1', periodos: ['M1'], titulo: 'Amostragem', professor: 'Ana', email: 'ana@ufu.br' },
  ]);
  for (const hora of ['07:00', '07:30', '09:00', '23:00']) {
    const lista = manchetes(agenda, `2027-03-03 ${hora}`);
    assert.ok(lista.length > 0);
    assert.ok(!JSON.stringify(lista).includes('@'));
    assert.ok(lista.every((m) => m.href === '#agenda' && m.selo && m.texto));
  }
});

test('a página traz o letreiro, com pausa, e ele respeita quem pediu menos movimento', () => {
  const pagina = ler('index.html'), estilo = ler('css/estilo.css'), codigo = ler('js/letreiro.js');
  assert.match(pagina, /<aside class="letreiro" id="letreiro" aria-label="Agora no laboratório">/);
  assert.match(pagina, /id="letreiro-pausa" aria-pressed="false" aria-label="Pausar o letreiro"/);
  assert.match(pagina, /<script src="js\/letreiro\.js\?v=\d+" defer><\/script>/);
  // O letreiro vem depois dos dados que usa: os computadores e os nomes.
  assert.ok(pagina.indexOf('js/homenageados.js') < pagina.indexOf('js/letreiro.js'));
  assert.ok(ler('js/app.js').includes("document.dispatchEvent(new CustomEvent('labcde:agenda'))"));
  assert.match(estilo, /@media \(prefers-reduced-motion: reduce\) \{\s*\.letreiro-fita, \.letreiro-vivo \{ animation: none; \}/);
  assert.ok(estilo.includes('.letreiro.parado .letreiro-fita { animation-play-state: paused; }'));
  // As cópias que fazem a fita emendar ficam fora do alcance do leitor de tela e do teclado.
  assert.ok(codigo.includes("copia.setAttribute('aria-hidden', 'true')") && codigo.includes('copia.inert = true'));
});

test('o endereço do laboratório é o mesmo na seção, no letreiro e sem JavaScript', () => {
  const pagina = ler('index.html');
  assert.match(pagina, /<dt>Onde fica<\/dt><dd><strong>Bloco 1J, sala 110<\/strong><\/dd>/);
  assert.match(pagina, /<span class="letreiro-etiqueta">Onde fica<\/span><span class="letreiro-texto">Bloco 1J, sala 110<\/span>/);
  assert.ok(ler('js/letreiro.js').includes("{ selo: 'Onde fica', texto: 'Bloco 1J, sala 110', href: '#laboratorio' }"));
});

test('cada computador tem um endereço próprio, que o mapa sabe abrir', () => {
  const dados = { window: {} };
  vm.runInNewContext(ler('js/maquinas.js'), dados);
  const fonte = /const ENDERECO = (\/.+\/[a-z]*);/.exec(ler('js/mapa.js'))[1];
  const endereco = vm.runInNewContext(fonte);
  for (const m of dados.window.LAB_MAQUINAS.maquinas) assert.ok(endereco.test(`#pc-${m.numero}`), `#pc-${m.numero}`);
  for (const outro of ['#pc-', '#pc-1a', '#mapa', '#pc-1/2', '#PC']) assert.ok(!endereco.test(outro), outro);
  // O letreiro aponta para o computador do dia com esse mesmo endereço.
  assert.ok(ler('js/letreiro.js').includes('href: `#pc-${m.numero}`'));
});
