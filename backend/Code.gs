/**
 * Reservas do Laboratório de Ciência de Dados e Estatística (IME/UFU).
 *
 * Roda no Google Apps Script e guarda tudo em uma planilha Google.
 * Instalação: veja o README.md. Execute configurar() uma única vez.
 *
 * O script vive dentro da planilha e só tem acesso a ela:
 * @OnlyCurrentDoc
 */

const FUSO = 'America/Sao_Paulo';
const NOME_LAB = 'Laboratório de Ciência de Dados e Estatística';
/** Quem responde a um e-mail do sistema fala com o laboratório. */
const EMAIL_LAB = 'lab.cde@ime.ufu.br';

/** Antecedência em dias úteis. Se EXIGIR for false, o site apenas avisa. */
const ANTECEDENCIA_DIAS_UTEIS = 3;
const EXIGIR_ANTECEDENCIA = false;

/** Horários de aula da UFU. T6 e N1 se sobrepõem: o conflito é calculado por hora. */
const PERIODOS = [
  { id: 'M1', turno: 'Manhã', inicio: '07:10', fim: '08:00' },
  { id: 'M2', turno: 'Manhã', inicio: '08:00', fim: '08:50' },
  { id: 'M3', turno: 'Manhã', inicio: '08:50', fim: '09:40' },
  { id: 'M4', turno: 'Manhã', inicio: '09:50', fim: '10:40' },
  { id: 'M5', turno: 'Manhã', inicio: '10:40', fim: '11:30' },
  { id: 'M6', turno: 'Manhã', inicio: '11:30', fim: '12:20' },
  { id: 'T1', turno: 'Tarde', inicio: '13:10', fim: '14:00' },
  { id: 'T2', turno: 'Tarde', inicio: '14:00', fim: '14:50' },
  { id: 'T3', turno: 'Tarde', inicio: '14:50', fim: '15:40' },
  { id: 'T4', turno: 'Tarde', inicio: '16:00', fim: '16:50' },
  { id: 'T5', turno: 'Tarde', inicio: '16:50', fim: '17:40' },
  { id: 'T6', turno: 'Tarde', inicio: '17:40', fim: '18:30' },
  { id: 'N1', turno: 'Noite', inicio: '18:10', fim: '19:00' },
  { id: 'N2', turno: 'Noite', inicio: '19:00', fim: '19:50' },
  { id: 'N3', turno: 'Noite', inicio: '19:50', fim: '20:40' },
  { id: 'N4', turno: 'Noite', inicio: '20:50', fim: '21:40' },
  { id: 'N5', turno: 'Noite', inicio: '21:40', fim: '22:30' },
];

/** E-mails do dia guardados para os códigos de acesso. Abaixo disso, os avisos não são enviados. */
const EMAILS_PARA_CODIGOS = 40;

/** Quanto dura o acesso em um aparelho que a pessoa marcou como seu. */
const DIAS_CONECTADO = 120;

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/** Abas da planilha e conteúdo inicial (calendário: Resolução CONGRAD nº 158/2025). */
const ABAS = {
  Professores: { colunas: ['email', 'nome', 'papel', 'ativo'], inicial: [] },
  Reservas: {
    colunas: ['id', 'grupo', 'data', 'periodos', 'disciplina', 'professor', 'email',
      'usuarios', 'software', 'status', 'criada_em', 'cancelada_em', 'cancelada_por', 'tipo'],
    inicial: [],
  },
  Grade: {
    colunas: ['semestre', 'dia', 'periodos', 'disciplina', 'professor'],
    inicial: [
      ['2027/1', 'segunda', 'N1,N2', 'Análise de Regressão', 'Lúcio'],
      ['2027/1', 'terça', 'N4,N5', 'Análise de Regressão', 'Lúcio'],
      ['2027/1', 'quinta', 'N4,N5', 'Estatística Computacional', 'Raquel'],
      ['2027/1', 'sexta', 'N2,N3', 'Estatística Computacional', 'Raquel'],
    ],
  },
  Semestres: {
    colunas: ['semestre', 'inicio', 'fim'],
    inicial: [['2027/1', '2027-03-01', '2027-07-03'], ['2027/2', '2027-08-02', '2027-12-04']],
  },
  Bloqueios: {
    colunas: ['inicio', 'fim', 'periodos', 'motivo'],
    inicial: [
      ['2027-03-26', '2027-03-26', '', 'Sexta-feira Santa'],
      ['2027-03-27', '2027-03-27', '', 'Recesso'],
      ['2027-04-21', '2027-04-21', '', 'Tiradentes'],
      ['2027-05-01', '2027-05-01', '', 'Dia do Trabalhador'],
      ['2027-05-27', '2027-05-27', '', 'Corpus Christi'],
      ['2027-05-28', '2027-05-29', '', 'Recesso'],
      ['2027-08-31', '2027-08-31', '', 'Aniversário de Uberlândia'],
      ['2027-09-07', '2027-09-07', '', 'Independência do Brasil'],
      ['2027-10-12', '2027-10-12', '', 'Nossa Senhora Aparecida'],
      ['2027-10-28', '2027-10-28', '', 'Dia do Servidor Público'],
      ['2027-11-02', '2027-11-02', '', 'Finados'],
      ['2027-11-15', '2027-11-15', '', 'Proclamação da República'],
      ['2027-11-20', '2027-11-20', '', 'Dia da Consciência Negra'],
    ],
  },
  Reposicoes: {
    colunas: ['data', 'aulas_de'],
    inicial: [
      ['2027-03-23', 'sexta'], ['2027-09-03', 'terça'],
      ['2027-10-02', 'terça'], ['2027-11-03', 'terça'],
    ],
  },
};

/* ---------- Instalação ---------- */

/** Execute uma vez no editor. Cria as abas e cadastra você como coordenação. */
function configurar() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  planilha.setSpreadsheetTimeZone(FUSO);
  Object.keys(ABAS).forEach(function (nome) {
    if (planilha.getSheetByName(nome)) return;
    const def = ABAS[nome];
    const aba = planilha.insertSheet(nome);
    // Formato de texto: impede que o Sheets reinterprete datas e fórmulas.
    aba.getRange(1, 1, aba.getMaxRows(), def.colunas.length).setNumberFormat('@');
    let linhas = def.inicial;
    if (nome === 'Professores') {
      linhas = [[Session.getEffectiveUser().getEmail(), 'Coordenação do laboratório', 'coordenador', 'sim']];
    }
    aba.getRange(1, 1, linhas.length + 1, def.colunas.length).setValues([def.colunas].concat(linhas));
    aba.setFrozenRows(1);
  });
  Logger.log('Planilha pronta: ' + planilha.getUrl());
}

/* ---------- Entrada web ---------- */

function doGet() {
  return json_({ ok: true, servico: NOME_LAB });
}

function doPost(e) {
  try {
    const p = JSON.parse(e.postData.contents);
    const acoes = {
      agenda: agenda_, pedirCodigo: pedirCodigo_, entrar: entrar_, sair: sair_,
      reservar: reservar_, minhas: minhas_, cancelar: cancelar_,
    };
    if (!Object.prototype.hasOwnProperty.call(acoes, p.acao)) falha_('Ação desconhecida.');
    return json_(Object.assign({ ok: true }, acoes[p.acao](p)));
  } catch (erro) {
    if (erro.publico) return json_(Object.assign({ ok: false, erro: erro.message }, erro.extra));
    console.error(erro.stack || erro);
    return json_({ ok: false, erro: 'O sistema de reservas falhou. Tente de novo em alguns minutos.' });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function falha_(mensagem, extra) {
  const erro = new Error(mensagem);
  erro.publico = true;
  erro.extra = extra || {};
  throw erro;
}

/* ---------- Agenda ---------- */

/**
 * Agenda pública de hoje ao fim do último semestre cadastrado. Nunca devolve e-mails.
 * O site recebe tudo de uma vez e troca de semana sem consultar o servidor de novo.
 */
function agenda_() {
  const cache = CacheService.getScriptCache();
  const hoje = agora_().slice(0, 10);
  const versao = cache.get('versao') || novaVersao_();
  const chave = 'agenda:' + hoje + ':' + versao;
  const guardada = cache.get(chave);
  if (guardada) return JSON.parse(descompactar_(guardada));

  const base = carregar_();
  const inicio = somarDias_(hoje, -((diaSemana_(hoje) + 6) % 7));
  const fim = base.semestres.reduce(function (m, s) { return s.fim > m ? s.fim : m; }, hoje);
  const dias = [];
  for (let data = inicio; data <= fim; data = somarDias_(data, 1)) {
    if (diaSemana_(data) === 0) continue;
    const dia = descreverDia_(base, data);
    if (!dia.semestre) continue;
    dias.push({
      data: data, semestre: dia.semestre.semestre, reposicao: dia.reposicao,
      ocupacoes: dia.ocupacoes.map(function (o) {
        return { tipo: o.tipo, id: o.id, periodos: o.periodos, titulo: o.titulo, professor: o.professor };
      }),
    });
  }
  const resposta = {
    periodos: PERIODOS, semestres: base.semestres, dias: dias,
    antecedencia: { dias: ANTECEDENCIA_DIAS_UTEIS, exigir: EXIGIR_ANTECEDENCIA },
  };
  const pacote = compactar_(JSON.stringify(resposta));
  // O cache aceita até 100 KB por item. Dez minutos bastam para refletir edições feitas por fora do Sheets.
  if (pacote.length < 100000) cache.put(chave, pacote, 600);
  return resposta;
}

/** Descarta a agenda guardada. Quem ainda monta a versão antiga grava na chave antiga. */
function novaVersao_() {
  const versao = Utilities.getUuid();
  CacheService.getScriptCache().put('versao', versao, 21600);
  return versao;
}

/** Gatilho simples do Sheets: uma edição na planilha aparece no site na consulta seguinte. */
function onEdit() { novaVersao_(); }

function compactar_(texto) {
  return Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(texto)).getBytes());
}

function descompactar_(pacote) {
  return Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(pacote), 'application/x-gzip')).getDataAsString();
}

function descreverDia_(base, data) {
  const semestre = base.semestres.filter(function (s) { return s.inicio <= data && data <= s.fim; })[0] || null;
  const letivo = diaLetivo_(base, data);
  const ocupacoes = [];
  base.bloqueios.forEach(function (b) {
    if (b.inicio <= data && data <= b.fim) {
      ocupacoes.push({ tipo: 'bloqueio', periodos: b.periodos, titulo: b.motivo, professor: '' });
    }
  });
  const fechado = ocupacoes.some(function (o) { return o.periodos.length === PERIODOS.length; });
  if (semestre && !fechado) {
    base.grade.forEach(function (g) {
      if (g.semestre === semestre.semestre && g.dia === letivo) {
        ocupacoes.push({ tipo: 'aula', periodos: g.periodos, titulo: g.disciplina, professor: g.professor });
      }
    });
  }
  base.reservas.forEach(function (r) {
    if (r.status === 'ativa' && r.data === data) {
      ocupacoes.push({
        tipo: 'reserva', id: r.id, periodos: r.periodos, titulo: r.disciplina,
        professor: r.professor, email: r.email,
      });
    }
  });
  return {
    semestre: semestre, ocupacoes: ocupacoes,
    reposicao: letivo === diaSemana_(data) ? null : DIAS[letivo],
  };
}

/** Dia da semana cujas aulas valem na data, considerando as reposições. */
function diaLetivo_(base, data) {
  return Object.prototype.hasOwnProperty.call(base.reposicoes, data) ? base.reposicoes[data] : diaSemana_(data);
}

/* ---------- Acesso por código ---------- */

function pedirCodigo_(p) {
  const email = normalizarEmail_(p.email);
  const pessoa = buscarPessoa_(email);
  if (!pessoa) falha_('Este e-mail não está cadastrado. Peça o cadastro à coordenação do laboratório.');
  const codigo = comTrava_(function () {
    const cache = CacheService.getScriptCache();
    if (cache.get('espera:' + email)) falha_('Já enviamos um código. Aguarde um minuto para pedir outro.');
    const pedidos = Number(cache.get('pedidos:' + email) || 0);
    if (pedidos >= 5) falha_('Muitos códigos pedidos. Tente de novo em uma hora.');
    const novo = String(parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 12), 16) % 1000000).padStart(6, '0');
    cache.put('espera:' + email, '1', 60);
    cache.put('pedidos:' + email, String(pedidos + 1), 3600);
    cache.put('codigo:' + email, JSON.stringify({ hash: hash_(email + novo), tentativas: 0 }), 600);
    return novo;
  });
  try {
    MailApp.sendEmail({
      to: email, name: NOME_LAB, replyTo: EMAIL_LAB, subject: 'Código de acesso: ' + codigo,
      body: 'Olá, ' + pessoa.nome + '.\n\nSeu código para reservar o laboratório é ' + codigo +
        '. Ele vale por 10 minutos.\n\nSe você não pediu este código, ignore esta mensagem.',
    });
  } catch (erro) {
    console.error(erro);
    CacheService.getScriptCache().remove('espera:' + email);
    falha_('Não foi possível enviar o e-mail com o código. Tente mais tarde.');
  }
  return {};
}

function entrar_(p) {
  const email = normalizarEmail_(p.email);
  const resultado = comTrava_(function () {
    const cache = CacheService.getScriptCache();
    const guardado = JSON.parse(cache.get('codigo:' + email) || 'null');
    if (!guardado) return 'expirado';
    if (guardado.hash === hash_(email + String(p.codigo || '').trim())) {
      cache.remove('codigo:' + email);
      return 'certo';
    }
    guardado.tentativas++;
    if (guardado.tentativas >= 5) {
      cache.remove('codigo:' + email);
      return 'expirado';
    }
    cache.put('codigo:' + email, JSON.stringify(guardado), 600);
    return 'errado';
  });
  if (resultado === 'expirado') falha_('O código expirou. Peça um novo.');
  if (resultado === 'errado') falha_('Código incorreto. Confira o e-mail e tente de novo.');
  const pessoa = buscarPessoa_(email);
  if (!pessoa) falha_('Este e-mail não está cadastrado.');
  const token = Utilities.getUuid() + Utilities.getUuid();
  const chave = 'sessao:' + hash_(token);
  if (p.lembrar) {
    comTrava_(function () {
      limparSessoes_();
      const vence = Date.now() + DIAS_CONECTADO * 86400000;
      PropertiesService.getScriptProperties().setProperty(chave, JSON.stringify({ email: email, vence: vence }));
    });
  } else {
    CacheService.getScriptCache().put(chave, email, 21600);
  }
  return Object.assign({ token: token }, dadosDaPessoa_(pessoa));
}

/** Apaga acessos vencidos para não encher o armazenamento do script. */
function limparSessoes_() {
  const props = PropertiesService.getScriptProperties();
  const todas = props.getProperties();
  Object.keys(todas).forEach(function (chave) {
    if (chave.indexOf('sessao:') === 0 && JSON.parse(todas[chave]).vence < Date.now()) props.deleteProperty(chave);
  });
}

function sair_(p) {
  const chave = 'sessao:' + hash_(String(p.token || ''));
  CacheService.getScriptCache().remove(chave);
  PropertiesService.getScriptProperties().deleteProperty(chave);
  return {};
}

function pessoaDoToken_(token) {
  const chave = 'sessao:' + hash_(String(token || ''));
  const email = CacheService.getScriptCache().get(chave);
  if (email) return buscarPessoa_(email);
  const guardada = JSON.parse(PropertiesService.getScriptProperties().getProperty(chave) || 'null');
  return guardada && guardada.vence > Date.now() ? buscarPessoa_(guardada.email) : null;
}

function exigirPessoa_(p) {
  const pessoa = pessoaDoToken_(p.token);
  if (!pessoa) falha_('Sua sessão expirou. Entre de novo.', { entrar: true });
  return pessoa;
}

function buscarPessoa_(email) {
  if (!email) return null;
  const linha = ler_('Professores').filter(function (l) {
    return normalizarEmail_(l.email) === email && texto_(l.ativo).toLowerCase() === 'sim';
  })[0];
  if (!linha) return null;
  return {
    email: email, nome: texto_(linha.nome),
    coordenador: texto_(linha.papel).toLowerCase() === 'coordenador',
  };
}

function publica_(pessoa) {
  return pessoa ? { nome: pessoa.nome, coordenador: pessoa.coordenador } : null;
}

/* ---------- Reservas ---------- */

function reservar_(p) {
  const pessoa = exigirPessoa_(p);
  const disciplina = limpar_(p.disciplina, 120);
  const software = limpar_(p.software, 300);
  const usuarios = Number(p.usuarios);
  const tipo = p.tipo === 'atividade' ? 'atividade' : 'disciplina';
  if (!/\p{L}.*\p{L}/u.test(disciplina)) falha_('Informe o nome da ' + tipo + '.');
  if (!Number.isInteger(usuarios) || usuarios < 1 || usuarios > 200) falha_('Informe o número estimado de usuários.');
  const itens = validarItens_(p.itens);
  if (p.repetirAte && !dataValida_(p.repetirAte)) falha_('Data final da repetição inválida.');

  const resultado = comTrava_(function () {
    const base = carregar_();
    const agora = agora_();
    const pedidos = expandir_(base, itens, p.repetirAte);
    const conflitos = [];
    const pulados = [];
    const livres = [];

    pedidos.forEach(function (pedido) {
      const dia = descreverDia_(base, pedido.data);
      const inicio = pedido.data + ' ' + periodo_(pedido.periodos[0]).inicio;
      if (!dia.semestre) falha_('O dia ' + dataBr_(pedido.data) + ' está fora do período letivo.');
      if (inicio <= agora) falha_('O horário de ' + dataBr_(pedido.data) + ' já começou ou passou.');
      if (EXIGIR_ANTECEDENCIA && !pessoa.coordenador &&
          diasUteisAte_(base, agora.slice(0, 10), pedido.data) < ANTECEDENCIA_DIAS_UTEIS) {
        falha_('A reserva exige ' + ANTECEDENCIA_DIAS_UTEIS + ' dias úteis de antecedência.');
      }
      const choque = dia.ocupacoes.filter(function (o) { return sobrepoe_(o.periodos, pedido.periodos); })[0];
      if (!choque) livres.push(pedido);
      else if (choque.tipo === 'bloqueio' && pedido.repetida) pulados.push({ data: pedido.data, motivo: choque.titulo });
      else conflitos.push({ data: pedido.data, motivo: choque.titulo });
    });

    if (conflitos.length && !p.pularConflitos) {
      falha_(conflitos.length === 1 ? 'Um dos horários já está ocupado.' : 'Há horários já ocupados.',
        { conflitos: conflitos, livres: livres.length });
    }
    if (!livres.length) falha_('Nenhum dos horários pedidos está livre.');

    const grupo = Utilities.getUuid();
    const linhas = livres.map(function (l) {
      return [Utilities.getUuid(), grupo, l.data, l.periodos.join(','), disciplina, pessoa.nome,
        pessoa.email, String(usuarios), software, 'ativa', agora, '', '', tipo];
    });
    const aba = aba_('Reservas');
    if (aba.getLastRow() + linhas.length > aba.getMaxRows()) aba.insertRowsAfter(aba.getMaxRows(), linhas.length);
    aba.getRange(aba.getLastRow() + 1, 1, linhas.length, linhas[0].length).setNumberFormat('@').setValues(linhas);
    SpreadsheetApp.flush();
    novaVersao_();
    return { criadas: livres, pulados: pulados.concat(conflitos) };
  });

  const lista = resultado.criadas.map(function (r) { return '  ' + descreverHorario_(r); }).join('\n');
  // Um só envio, com cópia para a coordenação, responde mais rápido que dois.
  avisar_(pessoa.email, 'Reserva confirmada: ' + disciplina + ' (' + pessoa.nome + ')',
    'O laboratório está reservado.\n\nProfessor(a): ' + pessoa.nome +
    '\n' + (tipo === 'atividade' ? 'Atividade: ' : 'Disciplina: ') + disciplina +
    '\nPessoas: ' + usuarios + (software ? '\nPrograma: ' + software : '') +
    '\n\n' + lista + '\n\nPara cancelar, abra "Minhas reservas" no site.', coordenacao_(pessoa));
  return {
    criadas: resultado.criadas.map(function (r) { return { data: r.data, periodos: r.periodos }; }),
    pulados: resultado.pulados,
    agenda: agenda_(),
    minhas: dadosDaPessoa_(pessoa),
  };
}

function minhas_(p) {
  return dadosDaPessoa_(exigirPessoa_(p));
}

function dadosDaPessoa_(pessoa) {
  const hoje = agora_().slice(0, 10);
  return {
    pessoa: publica_(pessoa),
    reservas: lerReservas_()
      .filter(function (r) { return r.email === pessoa.email && r.status === 'ativa' && r.data >= hoje; })
      .sort(function (a, b) { return (a.data + a.periodos[0]).localeCompare(b.data + b.periodos[0]); })
      .map(function (r) {
        return { id: r.id, grupo: r.grupo, data: r.data, periodos: r.periodos, disciplina: r.disciplina };
      }),
  };
}

/** Cancela uma reserva ou, com serie: true, ela e as seguintes do mesmo pedido. */
function cancelar_(p) {
  const pessoa = exigirPessoa_(p);
  const canceladas = comTrava_(function () {
    const reservas = carregar_().reservas;
    const agora = agora_();
    const alvo = reservas.filter(function (r) { return r.id === p.id && r.status === 'ativa'; })[0];
    if (!alvo) falha_('Esta reserva não existe mais.');
    if (alvo.email !== pessoa.email && !pessoa.coordenador) falha_('Só quem reservou ou a coordenação pode cancelar.');
    if (alvo.data < agora.slice(0, 10)) falha_('Esta reserva já passou.');
    const lista = p.serie ? reservas.filter(function (r) {
      return r.grupo === alvo.grupo && r.status === 'ativa' && r.data >= alvo.data;
    }) : [alvo];
    const aba = aba_('Reservas');
    const col = ABAS.Reservas.colunas.indexOf('status') + 1;
    lista.forEach(function (r) {
      aba.getRange(r.linha, col).setValue('cancelada');
      aba.getRange(r.linha, col + 2, 1, 2).setValues([[agora, pessoa.email]]);
    });
    SpreadsheetApp.flush();
    novaVersao_();
    return lista;
  });
  const dono = canceladas[0];
  const texto = canceladas.map(function (r) { return '  ' + descreverHorario_(r); }).join('\n');
  avisar_(dono.email, 'Reserva cancelada: ' + dono.disciplina + ' (' + dono.professor + ')',
    (dono.email === pessoa.email ? dono.professor + ' cancelou' : 'A coordenação cancelou') +
    ' estes horários de ' + dono.disciplina + ':\n\n' + texto, coordenacao_(pessoa));
  return { canceladas: canceladas.length, agenda: agenda_(), minhas: dadosDaPessoa_(pessoa) };
}

function validarItens_(itens) {
  if (!Array.isArray(itens) || !itens.length || itens.length > 120) falha_('Escolha ao menos um horário.');
  const porData = {};
  itens.forEach(function (i) {
    if (!i || !dataValida_(i.data) || !Array.isArray(i.periodos) || !i.periodos.length) falha_('Horário inválido.');
    if (diaSemana_(i.data) === 0) falha_('O laboratório não abre aos domingos.');
    i.periodos.forEach(function (id) { if (!periodo_(id)) falha_('Horário inválido.'); });
    porData[i.data] = (porData[i.data] || []).concat(i.periodos);
  });
  return Object.keys(porData).sort().map(function (data) {
    return { data: data, periodos: ordenar_(porData[data]), repetida: false };
  });
}

/** Repete cada item toda semana até a data final, seguindo as reposições do calendário. */
function expandir_(base, itens, ate) {
  if (!ate) return itens;
  const mapa = {};
  itens.forEach(function (item) {
    const semestre = descreverDia_(base, item.data).semestre;
    if (!semestre) falha_('O dia ' + dataBr_(item.data) + ' está fora do período letivo.');
    if (ate < item.data) falha_('A repetição precisa terminar depois do primeiro dia.');
    if (ate > semestre.fim) falha_('A repetição vai no máximo até ' + dataBr_(semestre.fim) + ', fim do semestre.');
    const letivo = diaLetivo_(base, item.data);
    for (let data = item.data; data <= ate; data = somarDias_(data, 1)) {
      if (data !== item.data && diaLetivo_(base, data) !== letivo) continue;
      if (!mapa[data]) mapa[data] = { data: data, periodos: [], repetida: true };
      mapa[data].periodos = ordenar_(mapa[data].periodos.concat(item.periodos));
      if (data === item.data) mapa[data].repetida = false;
    }
  });
  return Object.keys(mapa).sort().map(function (d) { return mapa[d]; });
}

/* ---------- Planilha ---------- */

function aba_(nome) {
  const aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nome);
  if (!aba) throw new Error('Aba ' + nome + ' não encontrada. Execute configurar().');
  return aba;
}

function ler_(nome) {
  const valores = aba_(nome).getDataRange().getValues();
  const cabecalho = valores[0].map(texto_);
  return valores.slice(1).map(function (linha, i) {
    const obj = { linha: i + 2 };
    cabecalho.forEach(function (c, j) { obj[c] = linha[j]; });
    return obj;
  }).filter(function (o) { return cabecalho.some(function (c) { return texto_(o[c]) !== ''; }); });
}

function carregar_() {
  const reposicoes = {};
  ler_('Reposicoes').forEach(function (l) { reposicoes[iso_(l.data)] = numeroDia_(l.aulas_de); });
  return {
    reposicoes: reposicoes,
    semestres: ler_('Semestres').map(function (l) {
      return { semestre: texto_(l.semestre), inicio: iso_(l.inicio), fim: iso_(l.fim) };
    }),
    grade: ler_('Grade').map(function (l) {
      return {
        semestre: texto_(l.semestre), dia: numeroDia_(l.dia), periodos: lista_(l.periodos),
        disciplina: texto_(l.disciplina), professor: texto_(l.professor),
      };
    }),
    bloqueios: ler_('Bloqueios').map(function (l) {
      const inicio = iso_(l.inicio);
      const periodos = lista_(l.periodos);
      return {
        inicio: inicio, fim: iso_(l.fim) || inicio, motivo: texto_(l.motivo) || 'Laboratório fechado',
        periodos: periodos.length ? periodos : PERIODOS.map(function (x) { return x.id; }),
      };
    }),
    reservas: lerReservas_(),
  };
}

function lerReservas_() {
  return ler_('Reservas').map(function (l) {
    return {
      linha: l.linha, id: texto_(l.id), grupo: texto_(l.grupo), data: iso_(l.data), periodos: lista_(l.periodos),
      disciplina: texto_(l.disciplina), professor: texto_(l.professor), email: normalizarEmail_(l.email),
      status: texto_(l.status),
    };
  });
}

/* ---------- Utilidades ---------- */

function comTrava_(fn) {
  const trava = LockService.getScriptLock();
  if (!trava.tryLock(20000)) falha_('O sistema está ocupado. Tente de novo em instantes.');
  try { return fn(); } finally { trava.releaseLock(); }
}

/** Um aviso que falha não desfaz a reserva, que já está gravada. */
function avisar_(para, assunto, corpo, copia) {
  try {
    if (MailApp.getRemainingDailyQuota() <= EMAILS_PARA_CODIGOS) return;
    const mensagem = { to: para, name: NOME_LAB, replyTo: EMAIL_LAB, subject: assunto, body: corpo };
    if (copia.length) mensagem.bcc = copia.join(',');
    MailApp.sendEmail(mensagem);
  } catch (erro) { console.error(erro); }
}

/** E-mails da coordenação, um por pessoa, sem quem fez a ação. */
function coordenacao_(autor) {
  const nomes = [autor.nome];
  return ler_('Professores').filter(function (l) {
    const nome = texto_(l.nome);
    if (texto_(l.papel).toLowerCase() !== 'coordenador' || texto_(l.ativo).toLowerCase() !== 'sim') return false;
    if (nomes.indexOf(nome) >= 0) return false;
    nomes.push(nome);
    return true;
  }).map(function (l) { return normalizarEmail_(l.email); });
}

function periodo_(id) { return PERIODOS.filter(function (x) { return x.id === id; })[0]; }

function ordenar_(ids) {
  return PERIODOS.map(function (x) { return x.id; }).filter(function (id) { return ids.indexOf(id) >= 0; });
}

function sobrepoe_(a, b) {
  return a.some(function (x) {
    return b.some(function (y) { return periodo_(x).inicio < periodo_(y).fim && periodo_(y).inicio < periodo_(x).fim; });
  });
}

function lista_(v) {
  const ids = texto_(v).toUpperCase().split(/[\s,;]+/).filter(String);
  ids.forEach(function (id) { if (!periodo_(id)) throw new Error('Período desconhecido na planilha: ' + id); });
  return ordenar_(ids);
}

function numeroDia_(v) {
  const n = DIAS.indexOf(texto_(v).toLowerCase().replace('-feira', ''));
  if (n < 0) throw new Error('Dia da semana desconhecido na planilha: ' + v);
  return n;
}

function texto_(v) { return v === null || v === undefined ? '' : String(v).trim(); }

function normalizarEmail_(v) { return texto_(v).toLowerCase(); }

/** Remove quebras de linha e o início que o Sheets leria como fórmula. */
function limpar_(v, max) {
  return texto_(v).replace(/\s+/g, ' ').replace(/^[=+\-@'\s]+/, '').slice(0, max);
}

/** Aceita data do Sheets, AAAA-MM-DD ou DD/MM/AAAA. */
function iso_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, FUSO, 'yyyy-MM-dd');
  const s = texto_(v);
  const br = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return br ? br[3] + '-' + br[2].padStart(2, '0') + '-' + br[1].padStart(2, '0') : s;
}

function dataValida_(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
}

function somarDias_(data, n) {
  const d = new Date(data + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function diaSemana_(data) { return new Date(data + 'T00:00:00Z').getUTCDay(); }

function diasUteisAte_(base, de, ate) {
  let n = 0;
  for (let d = somarDias_(de, 1); d <= ate; d = somarDias_(d, 1)) {
    const fechado = base.bloqueios.some(function (b) {
      return b.inicio <= d && d <= b.fim && b.periodos.length === PERIODOS.length;
    });
    if (diaSemana_(d) >= 1 && diaSemana_(d) <= 5 && !fechado) n++;
  }
  return n;
}

function agora_() { return Utilities.formatDate(new Date(), FUSO, 'yyyy-MM-dd HH:mm'); }

function dataBr_(data) { return data.split('-').reverse().join('/'); }

function descreverHorario_(r) {
  return DIAS[diaSemana_(r.data)] + ', ' + dataBr_(r.data) + ': ' + r.periodos.map(function (id) {
    return periodo_(id).inicio + ' às ' + periodo_(id).fim;
  }).join(', ');
}

function hash_(s) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s));
}
