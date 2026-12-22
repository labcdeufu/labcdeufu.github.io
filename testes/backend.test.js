// Rode com: node --test testes/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('./google-falso.js');
const codigo = fs.readFileSync(path.join(__dirname, '../backend/Code.gs'), 'utf8');

function montar(fonte = codigo) {
  let relogio = new Date('2027-03-01T10:00:00-03:00');
  let semEmail = false;
  let cota = 100;
  const falso = criarGoogleFalso({ agora: () => relogio, falharEmail: () => semEmail, cota: () => cota, console: { error() {} } });
  const api = carregarBackend(fonte, falso);
  const aba = (n) => falso.planilha.getSheetByName(n);
  const inserir = (n, l) => aba(n).getRange(aba(n).getLastRow() + 1, 1, 1, l.length).setValues([l]);
  inserir('Professores', ['Ana@ufu.br', 'Ana', 'professor', 'sim']);
  inserir('Professores', ['bia@ufu.br', 'Bia', 'professor', 'sim']);
  inserir('Professores', ['ex@ufu.br', 'Ex', 'professor', 'não']);
  const codigoDe = (e) => falso.emails.filter((m) => m.to === e && /Código/.test(m.subject)).at(-1).subject.slice(-6);
  const entrar = (email) => {
    assert.equal(api({ acao: 'pedirCodigo', email }).ok, true);
    const r = api({ acao: 'entrar', email, codigo: codigoDe(email.toLowerCase()) });
    assert.equal(r.ok, true);
    return r.token;
  };
  const reservar = (token, itens, mais) => api({ acao: 'reservar', token, itens, disciplina: 'Amostragem', usuarios: 20, ...mais });
  return { api, falso, aba, inserir, entrar, reservar, codigoDe, em: (s) => { relogio = new Date(s); }, cortarEmail: (v) => { semEmail = v; }, definirCota: (v) => { cota = v; } };
}
const dia = (r, data) => r.dias.find((d) => d.data === data);

test('a grade fixa de 2027/1 aparece e nenhum e-mail vaza', () => {
  const s = montar();
  s.reservar(s.entrar('ana@ufu.br'), [{ data: '2027-03-02', periodos: ['M1'] }]);
  const r = s.api({ acao: 'agenda', inicio: '2027-03-01' });
  assert.deepEqual(dia(r, '2027-03-01').ocupacoes[0].periodos, ['N1', 'N2']);
  assert.equal(dia(r, '2027-03-02').ocupacoes.length, 2);
  assert.ok(!JSON.stringify(r).includes('@'));
});

test('dupla reserva é recusada, inclusive T6 contra N1, que se sobrepõem', () => {
  const s = montar();
  const ana = s.entrar('ana@ufu.br');
  const bia = s.entrar('bia@ufu.br');
  assert.equal(s.reservar(ana, [{ data: '2027-03-03', periodos: ['T6'] }]).ok, true);
  for (const p of ['T6', 'N1']) {
    const r = s.reservar(bia, [{ data: '2027-03-03', periodos: [p] }]);
    assert.equal(r.ok, false);
    assert.equal(r.conflitos.length, 1);
  }
  assert.equal(s.reservar(bia, [{ data: '2027-03-03', periodos: ['T5', 'N2'] }]).ok, true);
  assert.equal(s.reservar(bia, [{ data: '2027-03-01', periodos: ['T6'] }]).ok, false, 'choca com a grade fixa');
});

test('repetição semanal pula feriado e segue as reposições', () => {
  const s = montar();
  const r = s.reservar(s.entrar('ana@ufu.br'), [{ data: '2027-03-05', periodos: ['M4', 'M5'] }], { repetirAte: '2027-04-09' });
  assert.deepEqual(r.criadas.map((c) => c.data),
    ['2027-03-05', '2027-03-12', '2027-03-19', '2027-03-23', '2027-04-02', '2027-04-09']);
  assert.deepEqual(r.pulados, [{ data: '2027-03-26', motivo: 'Sexta-feira Santa' }]);
  const a = s.api({ acao: 'agenda', inicio: '2027-03-22' });
  assert.equal(dia(a, '2027-03-23').reposicao, 'sexta');
  assert.ok(dia(a, '2027-03-23').ocupacoes.some((o) => o.titulo === 'Estatística Computacional'));
  assert.ok(!dia(a, '2027-03-23').ocupacoes.some((o) => o.titulo === 'Análise de Regressão'));
});

test('conflito na série não grava nada até a pessoa aceitar pular', () => {
  const s = montar();
  const ana = s.entrar('ana@ufu.br');
  const bia = s.entrar('bia@ufu.br');
  s.reservar(ana, [{ data: '2027-03-10', periodos: ['M1'] }]);
  const itens = [{ data: '2027-03-03', periodos: ['M1'] }];
  const antes = s.aba('Reservas').getLastRow();
  const r = s.reservar(bia, itens, { repetirAte: '2027-03-17' });
  assert.deepEqual([r.ok, r.livres, s.aba('Reservas').getLastRow()], [false, 2, antes]);
  assert.equal(s.reservar(bia, itens, { repetirAte: '2027-03-17', pularConflitos: true }).criadas.length, 2);
});

test('recusa passado, domingo, feriado, fora do semestre e dados inválidos', () => {
  const s = montar();
  const t = s.entrar('ana@ufu.br');
  const nao = (data, periodos, mais) => assert.equal(s.reservar(t, [{ data, periodos }], mais).ok, false, data);
  nao('2027-03-01', ['M1']);
  nao('2027-03-07', ['M1']);
  nao('2027-04-21', ['M1']);
  nao('2027-07-20', ['M1']);
  nao('2027-02-30', ['M1']);
  nao('2027-03-03', ['X9']);
  nao('2027-03-03', []);
  nao('2027-03-03', ['M1'], { disciplina: ' ' });
  nao('2027-03-03', ['M1'], { usuarios: 0 });
  nao('2027-03-03', ['M1'], { repetirAte: '2027-08-10' });
  assert.equal(s.aba('Reservas').getLastRow(), 1);
});

test('acesso: cadastro, inativo, tentativas, espera e validade', () => {
  const s = montar();
  assert.equal(s.api({ acao: 'pedirCodigo', email: 'aluno@ufu.br' }).ok, false);
  assert.equal(s.api({ acao: 'pedirCodigo', email: 'ex@ufu.br' }).ok, false);
  assert.equal(s.api({ acao: 'pedirCodigo', email: 'ANA@ufu.br ' }).ok, true);
  assert.equal(s.api({ acao: 'pedirCodigo', email: 'ana@ufu.br' }).ok, false, 'um por minuto');
  const certo = s.codigoDe('ana@ufu.br');
  const errado = certo === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i++) assert.equal(s.api({ acao: 'entrar', email: 'ana@ufu.br', codigo: errado }).ok, false);
  assert.equal(s.api({ acao: 'entrar', email: 'ana@ufu.br', codigo: certo }).ok, false, 'código queimado');
  const t = s.entrar('bia@ufu.br');
  assert.equal(s.api({ acao: 'entrar', email: 'bia@ufu.br', codigo: s.codigoDe('bia@ufu.br') }).ok, false, 'uso único');
  s.em('2027-03-01T17:00:00-03:00');
  assert.equal(s.api({ acao: 'minhas', token: t }).entrar, true);
  assert.equal(s.reservar('x', [{ data: '2027-03-03', periodos: ['M1'] }]).entrar, true);
});

test('manter conectado dura 120 dias, e sair ou desativar o cadastro encerra', () => {
  const s = montar();
  s.api({ acao: 'pedirCodigo', email: 'ana@ufu.br' });
  const { token } = s.api({ acao: 'entrar', email: 'ana@ufu.br', codigo: s.codigoDe('ana@ufu.br'), lembrar: true });
  s.em('2027-06-20T10:00:00-03:00');
  assert.equal(s.api({ acao: 'minhas', token }).ok, true);
  s.aba('Professores').getRange(3, 4).setValue('não');
  assert.equal(s.api({ acao: 'minhas', token }).entrar, true);
  s.aba('Professores').getRange(3, 4).setValue('sim');
  assert.equal(s.api({ acao: 'minhas', token }).ok, true);
  s.em('2027-07-01T10:00:00-03:00');
  assert.equal(s.api({ acao: 'minhas', token }).entrar, true, 'venceu');
  s.em('2027-06-20T10:00:00-03:00');
  s.api({ acao: 'sair', token });
  assert.equal(s.api({ acao: 'minhas', token }).entrar, true);
});

test('cancelar: só quem reservou ou a coordenação, e o horário volta a ficar livre', () => {
  const s = montar();
  const ana = s.entrar('ana@ufu.br');
  const bia = s.entrar('bia@ufu.br');
  const coord = s.entrar('coordenacao@exemplo.br');
  s.reservar(ana, [{ data: '2027-03-03', periodos: ['M1'] }], { repetirAte: '2027-03-31' });
  const lista = s.api({ acao: 'minhas', token: ana }).reservas;
  assert.equal(lista.length, 5);
  assert.equal(s.api({ acao: 'cancelar', token: bia, id: lista[0].id }).ok, false);
  assert.equal(s.api({ acao: 'cancelar', token: ana, id: lista[0].id }).canceladas, 1);
  assert.equal(s.reservar(bia, [{ data: '2027-03-03', periodos: ['M1'] }]).ok, true);
  assert.equal(s.api({ acao: 'cancelar', token: coord, id: lista[2].id, serie: true }).canceladas, 3);
  assert.deepEqual(s.api({ acao: 'minhas', token: ana }).reservas.map((r) => r.data), ['2027-03-10']);
  assert.match(s.falso.emails.at(-1).body, /A coordenação cancelou/);
});

test('fórmula no nome da disciplina é neutralizada e e-mail fora do ar não perde a reserva', () => {
  const s = montar();
  const t = s.entrar('ana@ufu.br');
  s.cortarEmail(true);
  assert.equal(s.reservar(t, [{ data: '2027-03-03', periodos: ['M1'] }], { disciplina: '=IMPORTXML("x")' }).ok, true);
  assert.equal(s.aba('Reservas').getDataRange().getValues()[1][4], 'IMPORTXML("x")');
});

test('datas digitadas na planilha como DD/MM/AAAA funcionam', () => {
  const s = montar();
  s.inserir('Bloqueios', ['03/03/2027', '', 'M1,M2', 'Manutenção']);
  const t = s.entrar('ana@ufu.br');
  assert.equal(s.reservar(t, [{ data: '2027-03-03', periodos: ['M2'] }]).ok, false);
  assert.equal(s.reservar(t, [{ data: '2027-03-03', periodos: ['M3'] }]).ok, true);
});

test('antecedência mínima, quando exigida', () => {
  const s = montar(codigo.replace('EXIGIR_ANTECEDENCIA = false', 'EXIGIR_ANTECEDENCIA = true'));
  const t = s.entrar('ana@ufu.br');
  assert.equal(s.reservar(t, [{ data: '2027-03-03', periodos: ['M1'] }]).ok, false);
  assert.equal(s.reservar(t, [{ data: '2027-03-04', periodos: ['M1'] }]).ok, true);
});

test('coordenação com dois e-mails recebe um aviso só, e cota baixa fica para os códigos', () => {
  const s = montar();
  s.inserir('Professores', ['outro@exemplo.br', 'Coordenação do laboratório', 'coordenador', 'sim']);
  const t = s.entrar('ana@ufu.br');
  s.falso.emails.length = 0;
  s.reservar(t, [{ data: '2027-03-03', periodos: ['M1'] }]);
  assert.deepEqual(s.falso.emails.map((m) => [m.to, m.bcc]), [['ana@ufu.br', 'coordenacao@exemplo.br']]);
  assert.equal(s.falso.emails[0].replyTo, 'lab.cde@ime.ufu.br');
  s.definirCota(40);
  assert.equal(s.reservar(t, [{ data: '2027-03-03', periodos: ['M2'] }]).ok, true);
  assert.equal(s.falso.emails.length, 1);
  assert.equal(s.api({ acao: 'pedirCodigo', email: 'bia@ufu.br' }).ok, true);
});

test('a agenda guardada nunca fica atrás de uma reserva, cancelamento ou edição', () => {
  const s = montar();
  const t = s.entrar('ana@ufu.br');
  const ver = () => dia(s.api({ acao: 'agenda' }), '2027-03-03').ocupacoes.length;
  assert.equal(ver(), 0);
  const r = s.reservar(t, [{ data: '2027-03-03', periodos: ['M1'] }]);
  assert.equal(dia(r.agenda, '2027-03-03').ocupacoes.length, 1);
  assert.equal(r.minhas.reservas.length, 1);
  assert.equal(ver(), 1);
  const c = s.api({ acao: 'cancelar', token: t, id: r.minhas.reservas[0].id });
  assert.deepEqual([c.minhas.reservas.length, ver()], [0, 0]);
  s.inserir('Bloqueios', ['2027-03-03', '', '', 'Manutenção']);
  assert.equal(ver(), 0, 'ainda guardada');
  simularEdicao();
  assert.equal(ver(), 1);
});

test('exige o nome da disciplina ou da atividade e guarda o tipo', () => {
  const s = montar();
  const t = s.entrar('ana@ufu.br');
  const itens = [{ data: '2027-03-03', periodos: ['M1'] }];
  assert.match(s.reservar(t, itens, { tipo: 'atividade', disciplina: ' 12 ' }).erro, /nome da atividade/);
  assert.equal(s.reservar(t, itens, { tipo: 'atividade', disciplina: 'Minicurso de R' }).ok, true);
  assert.equal(s.aba('Reservas').getDataRange().getValues()[1][13], 'atividade');
});
