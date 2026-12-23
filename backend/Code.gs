/**
 * Reservas do Laboratório de Ciência de Dados & Estatística (IME/UFU).
 *
 * Roda no Google Apps Script e guarda tudo em uma planilha Google.
 * Instalação: veja o README.md. Execute configurar() uma única vez.
 *
 * Os e-mails saem do endereço do laboratório (Microsoft 365) depois da conexão feita
 * no menu "LabCD&E" da planilha. Sem ela, saem pela conta Google que publicou o script.
 *
 * O script vive dentro da planilha de reservas. As mensagens ao laboratório ficam em uma segunda
 * planilha, criada por ele na conta Google que publica o sistema. Por isso a autorização do Google
 * fala nas planilhas dessa conta, e não só nesta: o script só abre a de reservas e a de mensagens.
 */

const FUSO = 'America/Sao_Paulo';
const NOME_LAB = 'Laboratório de Ciência de Dados & Estatística';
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

/**
 * Mensagens ao laboratório: problemas, reclamações e sugestões de estudantes e docentes.
 * Ficam em uma planilha separada da de reservas. Qualquer pessoa envia, sem entrar. Os tetos valem para todos juntos, porque o Apps Script
 * não informa de onde vem o pedido; o teto do dia também poupa a cota de e-mails.
 */
const MENSAGENS = {
  tipos: { problema: 'Problema', reclamacao: 'Reclamação', sugestao: 'Sugestão' },
  vinculos: { estudante: 'Estudante', docente: 'Docente', outro: 'Outro' },
  colunas: ['recebida_em', 'assunto', 'de', 'mensagem', 'nome', 'email', 'situacao'],
  minimo: 10, maximo: 2000, porDezMinutos: 5, porDia: 30,
  /** Planilha à parte, só das mensagens. O endereço dela fica guardado em 'mensagens:planilha'. */
  arquivo: 'Mensagens do LabCD&E', aba: 'Mensagens',
};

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

/** Execute uma vez no editor. Cria as abas e cadastra o e-mail do laboratório como coordenação. */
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
      // Nunca a conta Google de quem instala: o que é do laboratório fica nos e-mails do laboratório.
      linhas = [[EMAIL_LAB, 'Coordenação do laboratório', 'coordenador', 'sim']];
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
      reservar: reservar_, minhas: minhas_, cancelar: cancelar_, mensagem: mensagem_,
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
    // Com isto o site troca o "escreva para o e-mail" pelo formulário de mensagens.
    mensagens: { minimo: MENSAGENS.minimo, maximo: MENSAGENS.maximo },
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
    enviar_(email, 'Código de acesso: ' + codigo,
      'Olá, ' + pessoa.nome + '.\n\nSeu código para reservar o laboratório é ' + codigo +
      '. Ele vale por 10 minutos.\n\nSe você não pediu este código, ignore esta mensagem.', [], true);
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
  // Um só envio, com cópia para o laboratório, responde mais rápido que dois.
  avisar_(pessoa.email, 'Reserva confirmada: ' + disciplina + ' (' + pessoa.nome + ')',
    'O laboratório está reservado.\n\nProfessor(a): ' + pessoa.nome +
    '\n' + (tipo === 'atividade' ? 'Atividade: ' : 'Disciplina: ') + disciplina +
    '\nPessoas: ' + usuarios + (software ? '\nPrograma: ' + software : '') +
    '\n\n' + lista + '\n\nPara cancelar, abra "Minhas reservas" no site.', copia_(pessoa.email));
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
    ' estes horários de ' + dono.disciplina + ':\n\n' + texto, copia_(dono.email));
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

/* ---------- Mensagens ao laboratório ---------- */

/**
 * Guarda a mensagem na planilha de mensagens e avisa o e-mail do laboratório. Não exige entrar e não
 * olha a sessão: quem escreve sem nome e sem e-mail fica anônimo, mesmo estando conectado.
 */
function mensagem_(p) {
  const curto = function (v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; };
  const rotulo = function (grupo, chave) {
    return typeof chave === 'string' && Object.prototype.hasOwnProperty.call(grupo, chave) ? grupo[chave] : '';
  };
  // Campo que ninguém vê na página: só um robô preenche. Ele recebe "ok" e nada é guardado.
  if (texto_(curto(p.referencia, 50))) return {};

  const assunto = rotulo(MENSAGENS.tipos, p.tipo);
  const de = rotulo(MENSAGENS.vinculos, p.vinculo);
  if (!assunto) falha_('Escolha o assunto da mensagem.');
  if (!de) falha_('Diga se você é estudante, docente ou outro.');
  if (typeof p.texto === 'string' && p.texto.length > MENSAGENS.maximo * 3) {
    falha_('A mensagem passa de ' + MENSAGENS.maximo + ' caracteres. Encurte e envie de novo.');
  }
  const texto = limparLongo_(curto(p.texto, MENSAGENS.maximo * 3));
  if (texto.length > MENSAGENS.maximo) {
    falha_('A mensagem passa de ' + MENSAGENS.maximo + ' caracteres. Encurte e envie de novo.');
  }
  if (texto.length < MENSAGENS.minimo || !/\p{L}[\s\S]*\p{L}/u.test(texto)) {
    falha_('Escreva a mensagem com pelo menos ' + MENSAGENS.minimo + ' caracteres.');
  }
  const nome = limpar_(curto(p.nome, 300), 80);
  const email = normalizarEmail_(curto(p.email, 300));
  if (email && (email.length > 120 || !/^[a-z0-9][^\s@<>,;"']*@[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/.test(email))) {
    falha_('Confira o e-mail: ele parece incompleto. Se preferir, deixe em branco.');
  }

  const agora = agora_();
  const endereco = comTrava_(function () {
    const planilha = planilhaDeMensagens_();
    contarMensagem_(agora.slice(0, 10));
    const aba = planilha.getSheetByName(MENSAGENS.aba) || planilha.getSheets()[0];
    if (aba.getLastRow() === 0) {
      // Planilha nova, ou esvaziada por alguém: cabeçalho, com as colunas em formato de texto
      // para o Sheets não reinterpretar datas e fórmulas.
      aba.getRange(1, 1, aba.getMaxRows(), MENSAGENS.colunas.length).setNumberFormat('@');
      aba.getRange(1, 1, 1, MENSAGENS.colunas.length).setValues([MENSAGENS.colunas]);
      aba.setFrozenRows(1);
    }
    const linha = [agora, assunto, de, texto, nome, email, 'nova'];
    if (aba.getLastRow() + 1 > aba.getMaxRows()) aba.insertRowsAfter(aba.getMaxRows(), 1);
    aba.getRange(aba.getLastRow() + 1, 1, 1, linha.length).setNumberFormat('@').setValues([linha]);
    SpreadsheetApp.flush();
    return planilha.getUrl();
  });

  avisar_(EMAIL_LAB, 'Mensagem pelo site: ' + assunto + ' (' + de + ')',
    'Chegou uma mensagem pelo site do laboratório.\n\nAssunto: ' + assunto + '\nDe: ' + de +
    '\nNome: ' + (nome || 'não informado') + '\nE-mail: ' + (email || 'não informado') +
    '\nRecebida em: ' + dataBr_(agora.slice(0, 10)) + ', ' + agora.slice(11) +
    '\n\n' + texto + '\n\n--\nA mensagem também está na planilha de mensagens:\n' + endereco +
    '\nNome e e-mail foram digitados por quem escreveu e não foram conferidos.', []);
  return {};
}

/**
 * Abre a planilha de mensagens. Na primeira mensagem ela ainda não existe e é criada aqui, pelo
 * próprio sistema: assim pertence à conta Google que o publicou, a única que ele sabe que pode abrir.
 */
function planilhaDeMensagens_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('mensagens:planilha');
  if (id) {
    try {
      return SpreadsheetApp.openById(id);
    } catch (erro) {
      // Não cria outra sozinho: uma falha passageira do Google espalharia as mensagens em dois arquivos.
      console.error(erro);
      falha_('Não foi possível guardar a mensagem agora. Tente de novo em alguns minutos ou escreva para ' + EMAIL_LAB + '.');
    }
  }
  const planilha = SpreadsheetApp.create(MENSAGENS.arquivo);
  // Guardado logo: se algo falhar daqui em diante, a próxima mensagem não cria um segundo arquivo.
  props.setProperty('mensagens:planilha', planilha.getId());
  planilha.setSpreadsheetTimeZone(FUSO);
  planilha.getSheets()[0].setName(MENSAGENS.aba);
  return planilha;
}

/** Conta a mensagem nos dois tetos, o de dez minutos e o do dia, e recusa quando um deles encheu. */
function contarMensagem_(hoje) {
  const cache = CacheService.getScriptCache();
  const props = PropertiesService.getScriptProperties();
  const janela = JSON.parse(cache.get('mensagens:janela') || 'null') || { n: 0, ate: Date.now() + 600000 };
  const dia = JSON.parse(props.getProperty('mensagens:dia') || 'null');
  const noDia = dia && dia.dia === hoje ? dia.n : 0;
  if (janela.n >= MENSAGENS.porDezMinutos || noDia >= MENSAGENS.porDia) {
    falha_('Recebemos muitas mensagens em pouco tempo. Tente de novo mais tarde ou escreva para ' + EMAIL_LAB + '.');
  }
  janela.n++;
  cache.put('mensagens:janela', JSON.stringify(janela), Math.max(1, Math.ceil((janela.ate - Date.now()) / 1000)));
  props.setProperty('mensagens:dia', JSON.stringify({ dia: hoje, n: noDia + 1 }));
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

/* ---------- E-mail ---------- */

/**
 * Os e-mails do sistema saem de EMAIL_LAB, pelo Microsoft 365, depois que a coordenação
 * conecta a conta no menu "LabCD&E" da planilha (passo a passo no README.md).
 * Sem conexão, ou se ela falhar, saem pela conta Google que publicou o script,
 * com resposta para EMAIL_LAB.
 */
const MICROSOFT = {
  entrada: 'https://login.microsoftonline.com/' + EMAIL_LAB.split('@')[1] + '/oauth2/v2.0/',
  envio: 'https://graph.microsoft.com/v1.0/me/sendMail',
  // Só o necessário: saber quem entrou, enviar e-mail e renovar o acesso sem pedir de novo.
  escopo: 'openid profile offline_access https://graph.microsoft.com/Mail.Send',
};

/**
 * Fim dos e-mails que saem pela conta Google. A caixa dessa conta não é lida, então o aviso
 * manda escrever para EMAIL_LAB (o botão "Responder" já leva para lá, pelo replyTo).
 */
const RODAPE_GOOGLE = '\n\n--\nEsta é uma mensagem automática do sistema de reservas do LabCD&E.\n' +
  'O endereço que a enviou não é lido. Para falar com o laboratório, escreva para ' + EMAIL_LAB + '.';

/** "essencial" é o código de acesso: sai mesmo com a cota do Google no fim e não fica nos Enviados. */
function enviar_(para, assunto, corpo, copia, essencial) {
  if (enviarPeloLaboratorio_(para, assunto, corpo, copia, !essencial)) return;
  if (!essencial && MailApp.getRemainingDailyQuota() <= EMAILS_PARA_CODIGOS) return;
  const mensagem = { to: para, name: NOME_LAB, replyTo: EMAIL_LAB, subject: assunto, body: corpo + RODAPE_GOOGLE };
  if (copia.length) mensagem.bcc = copia.join(',');
  MailApp.sendEmail(mensagem);
}

/** Devolve false quando não há conexão ou quando ela falha: o envio segue pelo Google. */
function enviarPeloLaboratorio_(para, assunto, corpo, copia, guardar) {
  if (!PropertiesService.getScriptProperties().getProperty('ms:renovacao')) return false;
  try {
    enviarMicrosoft_(para, assunto, corpo, copia, guardar);
    return true;
  } catch (erro) {
    console.error(erro);
    if (erro.conexao) avisarQueda_(erro.message);
    return false;
  }
}

function enviarMicrosoft_(para, assunto, corpo, copia, guardar) {
  const destino = function (e) { return { emailAddress: { address: e } }; };
  const pedido = JSON.stringify({
    message: {
      subject: assunto, body: { contentType: 'Text', content: corpo },
      toRecipients: [destino(para)], bccRecipients: copia.map(destino),
    },
    saveToSentItems: guardar,
  });
  for (let tentativa = 0; ; tentativa++) {
    const r = UrlFetchApp.fetch(MICROSOFT.envio, {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + acessoMicrosoft_() }, payload: pedido,
    });
    const status = r.getResponseCode();
    if (status === 202) return;
    // Acesso recusado antes da hora: descarta o guardado e tenta uma vez com um novo.
    if (status === 401 && tentativa === 0) {
      CacheService.getScriptCache().remove('ms:acesso');
      continue;
    }
    let motivo = r.getContentText().slice(0, 300);
    try { motivo = JSON.parse(r.getContentText()).error.message || motivo; } catch (e) { /* resposta sem JSON */ }
    const erro = new Error('O Microsoft 365 recusou o envio (HTTP ' + status + '): ' + motivo);
    erro.conexao = status === 401 || status === 403;
    throw erro;
  }
}

/** Token de acesso em vigor: o guardado ou um novo, obtido com o token de renovação. */
function acessoMicrosoft_() {
  const guardado = CacheService.getScriptCache().get('ms:acesso');
  if (guardado) return guardado;
  const props = PropertiesService.getScriptProperties();
  const r = pedirMicrosoft_('token', {
    grant_type: 'refresh_token', client_id: props.getProperty('ms:cliente'),
    refresh_token: props.getProperty('ms:renovacao'), scope: MICROSOFT.escopo,
  });
  if (!r.access_token) {
    const erro = new Error('O Microsoft 365 não renovou o acesso. ' + explicarMicrosoft_(r));
    erro.conexao = ['invalid_grant', 'interaction_required', 'invalid_client', 'unauthorized_client'].indexOf(r.error) >= 0;
    throw erro;
  }
  guardarAcesso_(r);
  return r.access_token;
}

/** A Microsoft troca o token de renovação a cada uso: o novo vale por mais 90 dias. */
function guardarAcesso_(r) {
  if (r.refresh_token) PropertiesService.getScriptProperties().setProperty('ms:renovacao', r.refresh_token);
  const segundos = Math.max(60, Math.min(21600, Number(r.expires_in || 3600) - 300));
  CacheService.getScriptCache().put('ms:acesso', r.access_token, segundos);
}

function pedirMicrosoft_(caminho, campos) {
  const r = UrlFetchApp.fetch(MICROSOFT.entrada + caminho, { method: 'post', payload: campos, muteHttpExceptions: true });
  try { return JSON.parse(r.getContentText()); } catch (erro) {
    return { error: 'resposta_invalida', error_description: 'Resposta inesperada (HTTP ' + r.getResponseCode() + ').' };
  }
}

/** Mensagem da Microsoft, sem os identificadores de rastreio, com o que fazer nos casos conhecidos. */
function explicarMicrosoft_(r) {
  const original = texto_(r.error_description || r.error || 'Sem detalhes.').split(/\s*Trace ID:/)[0];
  const dicas = [
    [/AADSTS7000218/, 'No registro do aplicativo, em Autenticação, ative "Permitir fluxos de cliente público" e salve.'],
    [/AADSTS700016|AADSTS90002|AADSTS900023/, 'Confira o ID do aplicativo: ele precisa ter sido registrado na organização da UFU.'],
    [/AADSTS65001|AADSTS90094/, 'A UFU exige que um administrador aprove este aplicativo. Fale com o setor de TI.'],
    [/AADSTS53003|AADSTS530\d\d/, 'A UFU bloqueia este tipo de entrada. Fale com o setor de TI.'],
    [/AADSTS700082|AADSTS50173|AADSTS70000|AADSTS50078|invalid_grant/, 'A autorização venceu ou foi cancelada. Refaça a conexão no menu LabCD&E da planilha.'],
  ];
  const dica = dicas.filter(function (d) { return d[0].test(original) || d[0].test(texto_(r.error)); })[0];
  return (dica ? dica[1] + '\n\n' : '') + 'Mensagem da Microsoft: ' + original;
}

/** Uma vez por dia, avisa pelo Google que o e-mail do laboratório parou de enviar. */
function avisarQueda_(motivo) {
  try {
    const props = PropertiesService.getScriptProperties();
    const hoje = agora_().slice(0, 10);
    if (props.getProperty('ms:avisado') === hoje) return;
    props.setProperty('ms:avisado', hoje);
    MailApp.sendEmail({
      to: EMAIL_LAB, name: NOME_LAB,
      subject: 'O sistema de reservas não conseguiu enviar pelo e-mail do laboratório',
      body: 'Os e-mails do sistema estão saindo pela conta Google que publicou o sistema, até a conexão ser refeita. ' +
        'As reservas continuam funcionando.\n\nPara refazer: abra a planilha de reservas e use o menu ' +
        'LabCD&E > Conectar o e-mail do laboratório.\n\n' + motivo,
    });
  } catch (erro) { console.error(erro); }
}

/* ---------- Menu da planilha: e-mail do laboratório e planilha de mensagens ---------- */

const TITULO_EMAIL = 'E-mail do laboratório';

function onOpen() {
  SpreadsheetApp.getUi().createMenu('LabCD&E')
    .addItem('Conectar o e-mail do laboratório', 'conectarEmail')
    .addItem('Enviar um e-mail de teste', 'testarEmail')
    .addItem('Desconectar o e-mail do laboratório', 'desconectarEmail')
    .addItem('Abrir a planilha de mensagens', 'planilhaDeMensagens')
    .addToUi();
}

/** Mostra onde estão as mensagens enviadas pelo site. Se a planilha sumiu, libera o sistema para criar outra. */
function planilhaDeMensagens() {
  const ui = SpreadsheetApp.getUi();
  const titulo = 'Mensagens ao laboratório';
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('mensagens:planilha');
  if (!id) {
    ui.alert(titulo, 'Ainda não chegou nenhuma mensagem pelo site. A planilha de mensagens é criada quando chegar ' +
      'a primeira, na conta Google que publicou o sistema, com o nome "' + MENSAGENS.arquivo + '".', ui.ButtonSet.OK);
    return;
  }
  let endereco = '';
  try { endereco = SpreadsheetApp.openById(id).getUrl(); } catch (erro) { console.error(erro); }
  if (endereco) {
    ui.alert(titulo, 'As mensagens enviadas pelo site ficam nesta planilha:\n\n' + endereco, ui.ButtonSet.OK);
    return;
  }
  const outra = ui.alert(titulo, 'Esta conta não conseguiu abrir a planilha de mensagens. Ela pertence à conta Google que ' +
    'publicou o sistema: entre com essa conta e tente de novo.\n\nSe a planilha foi apagada de vez, o sistema pode criar ' +
    'outra, vazia, quando chegar a próxima mensagem. Criar outra?', ui.ButtonSet.YES_NO);
  if (outra !== ui.Button.YES) return;
  props.deleteProperty('mensagens:planilha');
  ui.alert(titulo, 'Combinado. A próxima mensagem enviada pelo site cria uma planilha nova.', ui.ButtonSet.OK);
}

/**
 * A coordenação informa o ID do aplicativo registrado no Microsoft Entra, digita na página
 * da Microsoft o código mostrado aqui e entra com a conta do laboratório. O script nunca vê a senha.
 */
function conectarEmail() {
  const ui = SpreadsheetApp.getUi();
  const props = PropertiesService.getScriptProperties();
  try {
    let pendente = JSON.parse(props.getProperty('ms:pendente') || 'null');
    if (!pendente || pendente.vence < Date.now() + 60000) {
      const atual = props.getProperty('ms:cliente') || '';
      const pergunta = ui.prompt(TITULO_EMAIL, 'Cole o "ID do aplicativo (cliente)" registrado no Microsoft Entra.' +
        (atual ? '\nDeixe em branco para usar o mesmo de antes.' : ''), ui.ButtonSet.OK_CANCEL);
      if (pergunta.getSelectedButton() !== ui.Button.OK) return;
      const cliente = texto_(pergunta.getResponseText()) || atual;
      if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(cliente)) {
        falha_('Isso não parece um ID de aplicativo. O formato é 00000000-0000-0000-0000-000000000000.');
      }
      pendente = iniciarConexao_(cliente);
    }
    const ate = Utilities.formatDate(new Date(pendente.vence), FUSO, 'HH:mm');
    const seguir = ui.alert(TITULO_EMAIL,
      '1. Abra ' + pendente.endereco + ' em uma janela anônima do navegador.\n' +
      '2. Digite o código ' + pendente.codigo + '\n' +
      '3. Entre com ' + EMAIL_LAB + ' e aceite o pedido de permissão.\n\n' +
      'Só depois clique em OK. O código vale até ' + ate + '.', ui.ButtonSet.OK_CANCEL);
    if (seguir !== ui.Button.OK) return;

    const r = concluirConexao_(pendente);
    if (!r) {
      ui.alert(TITULO_EMAIL, 'A Microsoft ainda não recebeu a sua autorização. Termine os passos na página dela e ' +
        'escolha de novo "Conectar o e-mail do laboratório": o código ' + pendente.codigo + ' continua valendo até ' + ate + '.',
        ui.ButtonSet.OK);
      return;
    }
    props.deleteProperty('ms:pendente');
    const conta = contaDoToken_(r.id_token);
    if (conta !== EMAIL_LAB) {
      const aviso = conta
        ? 'Você entrou como ' + conta + ', e não como ' + EMAIL_LAB + '. Os e-mails do sistema sairiam desse endereço.'
        : 'Não foi possível conferir com qual conta você entrou.';
      if (ui.alert(TITULO_EMAIL, aviso + '\n\nUsar essa conta mesmo assim?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
    }

    desligarMicrosoft_();
    props.setProperty('ms:cliente', pendente.cliente);
    props.setProperty('ms:conta', conta);
    guardarAcesso_(r);
    // Só fica conectado se um envio de verdade der certo.
    try {
      enviarMicrosoft_(EMAIL_LAB, 'Teste: os e-mails do sistema de reservas saem deste endereço',
        'Se você recebeu esta mensagem, a conexão funcionou. Códigos de acesso e avisos de reserva ' +
        'passam a sair de ' + (conta || 'a conta conectada') + '.', [], true);
    } catch (erro) {
      desligarMicrosoft_();
      falha_('A conta entrou, mas o envio de teste falhou. A conexão não ficou ativa: os e-mails saem pela ' +
        'conta Google até você conectar de novo.\n\n' + erro.message);
    }
    ui.alert(TITULO_EMAIL, 'Pronto. Os e-mails do sistema agora saem de ' + (conta || 'a conta conectada') +
      '.\n\nEnviamos um teste para ' + EMAIL_LAB + ': confira se chegou.', ui.ButtonSet.OK);
  } catch (erro) {
    if (!erro.publico) console.error(erro);
    ui.alert(TITULO_EMAIL, erro.message, ui.ButtonSet.OK);
  }
}

function testarEmail() {
  const ui = SpreadsheetApp.getUi();
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('ms:renovacao')) {
    ui.alert(TITULO_EMAIL, 'O e-mail do laboratório não está conectado. Os e-mails do sistema saem pela conta Google ' +
      'que publicou o sistema, com resposta para ' + EMAIL_LAB + '.', ui.ButtonSet.OK);
    return;
  }
  try {
    enviarMicrosoft_(EMAIL_LAB, 'Teste do sistema de reservas', 'Este é um teste pedido no menu da planilha de reservas.', [], true);
    ui.alert(TITULO_EMAIL, 'Teste enviado de ' + (props.getProperty('ms:conta') || 'a conta conectada') + ' para ' +
      EMAIL_LAB + '. Confira a caixa de entrada.', ui.ButtonSet.OK);
  } catch (erro) {
    console.error(erro);
    ui.alert(TITULO_EMAIL, 'O envio falhou. Enquanto isso, os e-mails saem pela conta Google.\n\n' + erro.message, ui.ButtonSet.OK);
  }
}

function desconectarEmail() {
  const ui = SpreadsheetApp.getUi();
  const pergunta = 'Os e-mails do sistema voltam a sair pela conta Google que publicou o sistema. Desconectar?';
  if (ui.alert(TITULO_EMAIL, pergunta, ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  desligarMicrosoft_();
  ui.alert(TITULO_EMAIL, 'Desconectado.', ui.ButtonSet.OK);
}

/** Pede à Microsoft o código que a pessoa digita ao entrar com a conta do laboratório. */
function iniciarConexao_(cliente) {
  const r = pedirMicrosoft_('devicecode', { client_id: cliente, scope: MICROSOFT.escopo });
  if (!r.device_code || !r.user_code) falha_('A Microsoft não aceitou o pedido. ' + explicarMicrosoft_(r));
  const pendente = {
    cliente: cliente, dispositivo: r.device_code, codigo: r.user_code,
    endereco: r.verification_uri || 'https://microsoft.com/devicelogin',
    vence: Date.now() + Number(r.expires_in || 900) * 1000,
  };
  PropertiesService.getScriptProperties().setProperty('ms:pendente', JSON.stringify(pendente));
  return pendente;
}

/** Troca o código pelos tokens. Devolve null enquanto a pessoa não termina de entrar. */
function concluirConexao_(pendente) {
  const r = pedirMicrosoft_('token', {
    grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
    client_id: pendente.cliente, device_code: pendente.dispositivo,
  });
  if (r.error === 'authorization_pending' || r.error === 'slow_down') return null;
  if (r.access_token && r.refresh_token) return r;
  PropertiesService.getScriptProperties().deleteProperty('ms:pendente');
  if (r.error === 'authorization_declined') falha_('O pedido de permissão foi recusado na página da Microsoft. Nada mudou.');
  if (r.error === 'expired_token') falha_('O código venceu. Escolha "Conectar o e-mail do laboratório" para receber outro.');
  if (r.access_token) falha_('A Microsoft não liberou o acesso contínuo (offline_access), e sem ele a conexão cairia em uma hora.');
  falha_('A Microsoft não concluiu a conexão. ' + explicarMicrosoft_(r));
}

/** E-mail de quem entrou, lido do token de identidade. Vazio se não der para ler. */
function contaDoToken_(idToken) {
  try {
    let parte = String(idToken).split('.')[1];
    while (parte.length % 4) parte += '=';
    const dados = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parte)).getDataAsString());
    return normalizarEmail_(dados.preferred_username || dados.email || dados.upn);
  } catch (erro) { return ''; }
}

/** Esquece a conta conectada. O ID do aplicativo fica, para facilitar uma nova conexão. */
function desligarMicrosoft_() {
  const props = PropertiesService.getScriptProperties();
  ['ms:renovacao', 'ms:conta', 'ms:pendente', 'ms:avisado'].forEach(function (chave) { props.deleteProperty(chave); });
  CacheService.getScriptCache().remove('ms:acesso');
}

/* ---------- Utilidades ---------- */

function comTrava_(fn) {
  const trava = LockService.getScriptLock();
  if (!trava.tryLock(20000)) falha_('O sistema está ocupado. Tente de novo em instantes.');
  try { return fn(); } finally { trava.releaseLock(); }
}

/** Um aviso que falha não desfaz a reserva, que já está gravada. */
function avisar_(para, assunto, corpo, copia) {
  try { enviar_(para, assunto, corpo, copia, false); } catch (erro) { console.error(erro); }
}

/**
 * Quem recebe cópia dos avisos de reserva e de cancelamento: a caixa do laboratório, e só ela.
 * O papel "coordenador" na planilha dá poder de cancelar, mas não põe o e-mail da pessoa em cópia.
 */
function copia_(para) {
  return normalizarEmail_(para) === EMAIL_LAB ? [] : [EMAIL_LAB];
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

/** Como limpar_, mas mantém as quebras de linha: para textos longos, escritos em parágrafos. */
function limparLongo_(v) {
  return texto_(v).replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n')
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').replace(/\n{3,}/g, '\n\n')
    .replace(/^[=+\-@'\s]+/, '').trim();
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
