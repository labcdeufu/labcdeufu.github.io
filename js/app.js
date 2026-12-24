(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  /** Quanto dura o acesso com "Manter conectado". Tem de ser o mesmo número do backend/Code.gs. */
  const DIAS_CONECTADO = 120;
  const estado = {
    data: null, visao: null, agenda: null, dias: new Map(), escolha: new Map(), pedido: 0, modo: 'datas', atualizada: 0,
    token: localStorage.getItem('labcde-token') || sessionStorage.getItem('labcde-token'), pessoa: null, minhas: [],
  };

  /* ---------- Comunicação ---------- */

  async function api(acao, dados = {}) {
    const corpo = { acao, token: estado.token || undefined, ...dados };
    let r;
    if (window.LAB_DEMO) {
      r = await window.LAB_DEMO(corpo);
    } else {
      // text/plain evita a verificação prévia de CORS, que o Apps Script não responde.
      const resposta = await fetch(window.LAB_CONFIG.api, {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corpo),
      }).catch(() => null);
      r = resposta && await resposta.json().catch(() => null);
      if (!r) throw new Error('Sem resposta do sistema de reservas. Confira sua conexão e tente de novo.');
    }
    if (!r.ok) {
      if (r.entrar) definirSessao(null, null);
      throw Object.assign(new Error(r.erro), r);
    }
    return r;
  }

  function definirSessao(token, pessoa, lembrar) {
    estado.token = token;
    estado.pessoa = pessoa;
    if (!token) estado.minhas = [];
    localStorage.removeItem('labcde-token');
    sessionStorage.removeItem('labcde-token');
    if (token) (lembrar ? localStorage : sessionStorage).setItem('labcde-token', token);
    desenharConta();
  }

  /* ---------- Datas ---------- */

  const somar = (data, n) => {
    const d = new Date(data + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  const diaDaSemana = (data) => new Date(data + 'T00:00:00Z').getUTCDay();
  const segundaDe = (data) => somar(data, -((diaDaSemana(data) + 6) % 7));
  const curta = (data) => data.slice(8) + '/' + data.slice(5, 7);
  const hoje = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const agora = () => new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).slice(0, 16);
  const nomeDia = (data) => DIAS[diaDaSemana(data)];
  const semDomingo = (data) => (diaDaSemana(data) ? data : somar(data, 1));
  const tituloSemana = (seg) => {
    const sab = somar(seg, 5);
    const [m1, m2] = [MESES[seg.slice(5, 7) - 1], MESES[sab.slice(5, 7) - 1]];
    return `${+seg.slice(8)}${m1 === m2 ? '' : ' de ' + m1} a ${+sab.slice(8)} de ${m2} de ${sab.slice(0, 4)}`;
  };

  /* ---------- Elementos ---------- */

  function el(tag, props = {}, ...filhos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k in e && typeof v !== 'string') e[k] = v;
      else e.setAttribute(k, v);
    }
    e.append(...filhos.filter((f) => f !== null && f !== undefined && f !== false));
    return e;
  }

  const periodo = (id) => estado.agenda.periodos.find((p) => p.id === id);
  const sobrepoe = (a, b) => a.inicio < b.fim && b.inicio < a.fim;

  /** Junta horários em sequência: "19:00 às 20:40". */
  function faixas(ids) {
    const ordem = estado.agenda.periodos;
    const blocos = [];
    ordem.forEach((p, i) => {
      if (!ids.includes(p.id)) return;
      const ultimo = blocos.at(-1);
      if (ultimo && ultimo.i === i - 1 && ultimo.turno === p.turno) Object.assign(ultimo, { fim: p.fim, i });
      else blocos.push({ inicio: p.inicio, fim: p.fim, turno: p.turno, i });
    });
    return blocos.map((b) => `${b.inicio} às ${b.fim}`).join(', ');
  }
  const descrever = (r) => `${DIAS[diaDaSemana(r.data)]}, ${curta(r.data)}: ${faixas(r.periodos)}`;

  /* ---------- Agenda ---------- */

  /** Recebe a agenda inteira de uma vez. Trocar de dia, semana ou mês não consulta o servidor. */
  function usarAgenda(agenda) {
    const primeira = !estado.agenda;
    estado.agenda = agenda;
    estado.dias = new Map(agenda.dias.map((d) => [d.data, d]));
    if (primeira) {
      // Fora do período letivo, abre no início do próximo semestre.
      const dia = hoje();
      const dentro = agenda.semestres.some((s) => s.inicio <= dia && dia <= s.fim);
      const proximo = agenda.semestres.map((s) => s.inicio).filter((i) => i > dia).sort()[0];
      estado.data = semDomingo(!dentro && proximo ? proximo : dia);
    }
    // Um horário escolhido pode ter sido ocupado por outra pessoa.
    for (const [chave, e] of estado.escolha) if (ocupacaoEm(diaDe(e.data), periodo(e.periodo))) estado.escolha.delete(chave);
    desenharGrade();
    desenharSelecao();
    desenharMensagens();
    // O letreiro "Agora no laboratório" (js/letreiro.js) lê esta mesma agenda.
    window.LAB_AGENDA = agenda;
    document.dispatchEvent(new CustomEvent('labcde:agenda'));
  }

  function guardarAgenda(agenda) {
    estado.atualizada = Date.now();
    try { localStorage.setItem('labcde-agenda', JSON.stringify(agenda)); } catch { /* sem espaço: só perde a abertura rápida */ }
  }

  function usarPessoa(dados) {
    estado.pessoa = dados.pessoa;
    estado.minhas = dados.reservas;
    desenharConta();
  }

  /** Mostra na hora a última agenda vista neste aparelho e busca a atual em seguida. */
  async function atualizar() {
    const pedido = ++estado.pedido;
    $('atualizando').hidden = !estado.agenda;
    const [agenda, pessoa] = await Promise.allSettled([api('agenda'), estado.token ? api('minhas') : null]);
    if (pedido !== estado.pedido) return;
    $('atualizando').hidden = true;
    if (pessoa.status === 'fulfilled' && pessoa.value) usarPessoa(pessoa.value);
    if (agenda.status === 'fulfilled') {
      guardarAgenda(agenda.value);
      usarAgenda(agenda.value);
      avisar('');
    } else if (estado.agenda) {
      desenharGrade();
      avisar('Não foi possível atualizar a agenda. Confira sua conexão: os horários podem ter mudado.');
    } else {
      avisar(agenda.reason.message);
      $('grade').replaceChildren(el('p', { class: 'carregar' },
        el('button', { type: 'button', class: 'forte', onclick: () => location.reload() }, 'Tentar de novo')));
    }
  }

  /** Depois de reservar ou cancelar, o servidor já devolve tudo atualizado. */
  function receber(r) {
    estado.pedido++;
    $('atualizando').hidden = true;
    usarPessoa(r.minhas);
    guardarAgenda(r.agenda);
    usarAgenda(r.agenda);
  }

  const diaDe = (data) => estado.dias.get(data) || { data, semestre: null, reposicao: null, ocupacoes: [] };

  /** Dias úteis, de segunda a sábado, que a visão atual mostra. */
  function diasVisiveis() {
    if (estado.visao === 'dia') return [diaDe(estado.data)];
    if (estado.visao === 'semana') return semanaDe(estado.data);
    const mes = estado.data.slice(0, 7);
    const dias = [];
    for (let d = mes + '-01'; d.startsWith(mes); d = somar(d, 1)) if (diaDaSemana(d)) dias.push(diaDe(d));
    return dias;
  }
  const semanaDe = (data) => [0, 1, 2, 3, 4, 5].map((i) => diaDe(somar(segundaDe(data), i)));

  /** Primeiro e último dia que a agenda mostra. */
  const limites = () => ({
    primeiro: semDomingo(hoje()),
    ultimo: estado.agenda.semestres.map((s) => s.fim).sort().at(-1) || semDomingo(hoje()),
  });

  function irPara(data, visao = estado.visao) {
    const { primeiro, ultimo } = limites();
    estado.data = semDomingo(data < primeiro ? primeiro : data > ultimo ? ultimo : data);
    estado.visao = visao;
    desenharGrade();
  }

  function andar(sentido) {
    if (!estado.agenda) return;
    const { data, visao } = estado;
    if (visao === 'semana') return irPara(somar(data, 7 * sentido));
    if (visao === 'mes') {
      const primeiroDoMes = data.slice(0, 7) + '-01';
      return irPara(somar(primeiroDoMes, sentido > 0 ? 31 : -1).slice(0, 7) + '-01');
    }
    const vizinho = somar(data, sentido);
    irPara(diaDaSemana(vizinho) ? vizinho : somar(vizinho, sentido));
  }

  function escolherVisao(visao) {
    localStorage.setItem('labcde-visao', visao);
    estado.visao = visao;
    if (estado.agenda) desenharGrade();
  }

  function avisar(texto) {
    $('aviso-agenda').textContent = texto;
    $('aviso-agenda').hidden = !texto;
  }

  const TITULOS = {
    dia: (data) => `${nomeDia(data)}, ${+data.slice(8)} de ${MESES[data.slice(5, 7) - 1]}`,
    semana: (data) => tituloSemana(segundaDe(data)),
    mes: (data) => `${MESES[data.slice(5, 7) - 1]} de ${data.slice(0, 4)}`.replace(/^./, (l) => l.toUpperCase()),
  };
  const NAVEGAR = { dia: ['Dia anterior', 'Próximo dia'], semana: ['Semana anterior', 'Próxima semana'], mes: ['Mês anterior', 'Próximo mês'] };
  const FORA = { dia: 'Este dia está', semana: 'Esta semana está', mes: 'Este mês está' };

  function desenharGrade() {
    const { data, visao } = estado;
    const { primeiro, ultimo } = limites();
    const dias = diasVisiveis();
    // Dois dias da mesma unidade (dia, semana ou mês) têm a mesma chave.
    const unidade = { dia: (d) => d, semana: segundaDe, mes: (d) => d.slice(0, 7) }[visao];
    $('anterior').disabled = unidade(data) <= unidade(primeiro);
    $('proxima').disabled = unidade(data) >= unidade(ultimo);
    $('anterior').setAttribute('aria-label', NAVEGAR[visao][0]);
    $('proxima').setAttribute('aria-label', NAVEGAR[visao][1]);
    $('titulo-agenda').textContent = TITULOS[visao](data);
    $('ir-data').min = primeiro;
    $('ir-data').max = ultimo;
    $('ir-data').value = data;
    $('fora-periodo').textContent = `${FORA[visao]} fora do período letivo. Não há reservas.`;
    $('fora-periodo').hidden = dias.some((d) => d.semestre);
    $('dica-mes').hidden = visao !== 'mes';
    document.querySelectorAll('[data-visao]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.visao === visao)));

    $('abas-dias').hidden = visao !== 'dia';
    $('abas-dias').replaceChildren(...semanaDe(data).map((d, i) => el('button', {
      type: 'button', 'aria-pressed': String(d.data === data), 'aria-label': `${nomeDia(d.data)}, ${curta(d.data)}`,
      disabled: d.data < primeiro || d.data > ultimo,
      onclick: () => { irPara(d.data); $('abas-dias').children[i].focus(); },
    }, nomeDia(d.data).slice(0, 3), el('small', {}, d.data.slice(8)))));

    $('grade').className = `grade-caixa visao-${visao}`;
    $('grade').replaceChildren(visao === 'mes' ? tabelaMes(dias) : tabelaHorarios(dias));
  }

  /** Dia e semana: uma linha por horário de aula. */
  function tabelaHorarios(dias) {
    const { periodos } = estado.agenda;
    const cabeca = el('tr', {}, el('th', { class: 'hora', scope: 'col' }, 'Horário'), ...dias.map((d) => {
      const nome = nomeDia(d.data);
      const texto = [el('span', {}, nome.slice(0, 3), el('span', { class: 'resto' }, nome.slice(3))),
        el('small', {}, curta(d.data) + (d.reposicao ? `, aulas de ${d.reposicao}` : ''))];
      return el('th', { scope: 'col', class: d.data === hoje() ? 'hoje' : '' }, ...(dias.length === 1 ? texto : [el('button', {
        type: 'button', class: 'abrir-dia', 'aria-label': `Ver só ${nome}, ${curta(d.data)}`, onclick: () => irPara(d.data, 'dia'),
      }, ...texto)]));
    }));

    const corpo = el('tbody');
    periodos.forEach((p, n) => {
      const novoTurno = !n || periodos[n - 1].turno !== p.turno;
      if (novoTurno) corpo.append(el('tr', { class: 'turno' }, el('th', { colspan: String(dias.length + 1), scope: 'colgroup' }, p.turno)));
      corpo.append(el('tr', {}, el('th', { class: 'hora', scope: 'row' }, p.inicio, el('span', { class: 'resto' }, ` às ${p.fim}`)),
        ...dias.map((d) => celula(d, p, novoTurno ? null : periodos[n - 1]))));
    });
    return el('table', {}, el('thead', {}, cabeca), corpo);
  }

  /** Mês: um resumo por dia. Tocar no dia abre os horários dele. */
  function tabelaMes(dias) {
    const linhas = [];
    for (const d of dias) {
      const coluna = diaDaSemana(d.data) - 1;
      if (!linhas.length || !coluna) linhas.push(Array(6).fill(null));
      linhas.at(-1)[coluna] = d;
    }
    return el('table', {},
      el('thead', {}, el('tr', {}, ...DIAS.slice(1).map((n) => el('th', { scope: 'col' }, n.slice(0, 3), el('span', { class: 'resto' }, n.slice(3)))))),
      el('tbody', {}, ...linhas.map((l) => el('tr', {}, ...l.map((d) => (d ? diaDoMes(d) : el('td', { class: 'fora' })))))));
  }

  function diaDoMes(d) {
    const numero = el('span', { class: 'numero' }, String(+d.data.slice(8)));
    const classe = d.data === hoje() ? ' hoje' : '';
    if (!d.semestre || d.data < hoje()) return el('td', { class: 'fora' + classe }, el('div', { class: 'dia' }, numero));
    const livres = estado.agenda.periodos.filter((p) => livre(d, p)).length;
    const escolhidos = [...estado.escolha.values()].filter((e) => e.data === d.data).length;
    const situacao = livres ? `${livres} ${livres === 1 ? 'livre' : 'livres'}` : d.ocupacoes.some((o) => o.tipo === 'bloqueio') ? 'Fechado' : 'Cheio';
    const ordem = estado.agenda.periodos.map((p) => p.id);
    const eventos = d.ocupacoes.slice().sort((a, b) => ordem.indexOf(a.periodos[0]) - ordem.indexOf(b.periodos[0]));
    const mostrar = eventos.length > 3 ? 2 : 3;
    return el('td', { class: classe }, el('button', {
      type: 'button', class: 'dia',
      'aria-label': `${nomeDia(d.data)}, ${curta(d.data)}: ${situacao}${escolhidos ? `, ${escolhidos} escolhidos` : ''}. ${eventos.map((o) => o.titulo).join(', ')}`,
      onclick: () => irPara(d.data, 'dia'),
    }, el('span', { class: 'dia-topo' }, numero, el('span', { class: livres ? 'livres' : 'livres cheio' }, situacao)),
    escolhidos ? el('span', { class: 'evento escolhido' }, `✓ ${escolhidos}`, el('span', { class: 'resto' }, escolhidos === 1 ? ' escolhido' : ' escolhidos')) : null,
    ...eventos.slice(0, mostrar).map((o) => el('span', { class: `evento ${tipoDe(o)}` },
      o.tipo === 'bloqueio' ? '' : `${periodo(o.periodos[0]).inicio} `, el('span', { class: 'resto' }, o.titulo))),
    eventos.length > mostrar ? el('span', { class: 'mais' }, `+${eventos.length - mostrar}`) : null));
  }

  const ocupacaoEm = (dia, p) => dia.ocupacoes.find((o) => o.periodos.some((id) => sobrepoe(periodo(id), p)));

  const tipoDe = (o) => (estado.minhas.some((m) => m.id === o.id) ? 'minha' : o.tipo);
  const livre = (dia, p) => dia.semestre && `${dia.data} ${p.inicio}` > agora() && !ocupacaoEm(dia, p);

  function celula(dia, p, anterior) {
    const o = ocupacaoEm(dia, p);
    const td = (classe, ...f) => el('td', { class: classe }, ...f);
    const onde = `${nomeDia(dia.data)}, ${curta(dia.data)}, ${p.inicio}`;
    if (o) {
      const tipo = tipoDe(o);
      const segue = anterior && ocupacaoEm(dia, anterior) === o;
      const texto = segue ? [] : [o.titulo, o.professor && el('small', {}, o.professor)];
      if (o.tipo === 'reserva' && (tipo === 'minha' || estado.pessoa?.coordenador)) {
        return td(tipo + (segue ? ' segue' : ''), el('button', {
          type: 'button', class: 'ocupada', 'aria-label': `${onde}: ${o.titulo}, ${o.professor}. Ver reserva`,
          onclick: () => janelaReserva(dia.data, o),
        }, ...texto));
      }
      return td(tipo + (segue ? ' segue' : ''), el('div', { class: 'ocupada', title: o.titulo }, ...texto));
    }
    if (!livre(dia, p)) return td('fora');
    const chave = `${dia.data}|${p.id}`;
    return td('', el('button', {
      type: 'button', class: 'vaga', 'aria-pressed': String(estado.escolha.has(chave)), 'aria-label': `Reservar ${onde}`,
      onclick: (e) => {
        if (!estado.escolha.delete(chave)) estado.escolha.set(chave, { data: dia.data, periodo: p.id });
        e.currentTarget.setAttribute('aria-pressed', String(estado.escolha.has(chave)));
        desenharSelecao();
      },
    }));
  }

  function itensEscolhidos() {
    const dias = {};
    for (const { data, periodo: id } of estado.escolha.values()) (dias[data] ||= []).push(id);
    return Object.keys(dias).sort().map((data) => ({ data, periodos: dias[data] }));
  }

  function desenharSelecao() {
    const itens = itensEscolhidos();
    $('selecao').hidden = !itens.length;
    const semanal = estado.modo === 'semanal';
    const lista = itens.map(semanal ? (i) => `${DIAS[diaDaSemana(i.data)]}: ${faixas(i.periodos)}` : descrever);
    $('selecao-texto').replaceChildren(
      el('strong', {}, (estado.escolha.size === 1 ? '1 horário escolhido' : `${estado.escolha.size} horários escolhidos`) + (semanal ? ', toda semana' : '')),
      el('span', {}, lista.slice(0, 3).join('; ') + (lista.length > 3 ? ` e mais ${lista.length - 3}` : '')));
  }

  const EXPLICACAO = {
    datas: 'Toque em todos os horários que quiser. Você pode mudar de dia, de semana ou de mês e continuar escolhendo. No fim, toque em Continuar.',
    semanal: 'Toque nos horários da sua aula em uma semana só. O sistema repete toda semana até o fim do semestre, ou até o dia que você escolher, e pula os feriados.',
  };

  function escolherModo(modo) {
    estado.modo = modo;
    document.querySelectorAll('[data-modo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === modo)));
    $('explicacao').textContent = EXPLICACAO[modo];
    if (estado.agenda) desenharSelecao();
  }

  function limparEscolha() {
    estado.escolha.clear();
    desenharSelecao();
    if (estado.agenda) desenharGrade();
  }

  /* ---------- Conta ---------- */

  function desenharConta() {
    if (!window.LAB_DEMO && !window.LAB_CONFIG.api) return;
    $('conta').replaceChildren(...(estado.pessoa
      ? [el('button', { type: 'button', onclick: janelaMinhas }, 'Minhas reservas'), el('button', { type: 'button', onclick: sair }, 'Sair')]
      : [el('button', { type: 'button', onclick: () => janelaEntrar(null) }, 'Entrar')]));
  }

  async function sair() {
    await api('sair').catch(() => {});
    definirSessao(null, null);
    limparEscolha();
  }

  /* ---------- Janelas ---------- */

  function abrir(titulo, conteudo) {
    $('janela-titulo').textContent = titulo;
    $('janela-corpo').replaceChildren(conteudo);
    if (!$('janela').open) $('janela').showModal();
    conteudo.querySelector('input, .forte')?.focus();
    // A janela abre do começo, mesmo quando o primeiro campo fica depois de uma lista longa.
    $('janela-corpo').scrollTop = 0;
  }
  const fechar = () => $('janela').close();

  /** Fim de uma janela: fica preso embaixo enquanto o resto rola, para o botão nunca sumir. */
  const fim = (...filhos) => el('div', { class: 'fim' }, ...filhos);

  /** Formulário que trava o botão enquanto envia e mostra o erro no lugar. */
  function formulario(botao, enviar, ...campos) {
    const erro = el('p', { class: 'erro', role: 'alert', hidden: true });
    const enviarBotao = el('button', { class: 'forte', type: 'submit' }, botao);
    const f = el('form', {
      onsubmit: async (e) => {
        e.preventDefault();
        erro.hidden = true;
        enviarBotao.disabled = true;
        try {
          await enviar(Object.fromEntries(new FormData(f)));
        } catch (x) {
          erro.textContent = x.message;
          erro.hidden = false;
        } finally { enviarBotao.disabled = false; }
      },
    }, ...campos, fim(erro, el('div', { class: 'acoes' }, enviarBotao)));
    return f;
  }

  function janelaEntrar(depois) {
    abrir('Entrar', formulario('Enviar código', async ({ email }) => {
      await api('pedirCodigo', { email });
      janelaCodigo(email, depois);
    }, el('p', {}, el('strong', {}, 'Acesso só para docentes do IME UFU'), ', com o ', el('span', { class: 'junto' }, 'e-mail @ufu.br'), '.'),
    el('ul', { class: 'pontos' },
      el('li', {}, 'Reserve horários, acompanhe suas reservas e cancele as que não for usar.'),
      el('li', {}, 'Não há senha: enviamos um código de 6 números para o seu ', el('span', { class: 'junto' }, 'e-mail'), '.'),
      el('li', {}, `Depois de entrar, você pode ficar conectado neste aparelho por ${DIAS_CONECTADO} dias.`)),
    el('label', {}, 'Seu e-mail', el('input', { name: 'email', type: 'email', autocomplete: 'email', autocapitalize: 'off', required: true, placeholder: 'nome@ufu.br' }))));
  }

  function janelaCodigo(email, depois) {
    const celular = matchMedia('(pointer: coarse)').matches;
    const lembrar = el('input', { type: 'checkbox', checked: celular });
    const campo = el('input', {
      name: 'codigo', class: 'codigo', inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9]{6}', maxlength: '6', required: true,
      // Com os seis dígitos, entra sozinho.
      oninput: () => { if (/^\d{6}$/.test(campo.value)) campo.form.requestSubmit(); },
    });
    abrir('Digite o código', formulario('Entrar', async ({ codigo }) => {
      const r = await api('entrar', { email, codigo, lembrar: lembrar.checked });
      definirSessao(r.token, r.pessoa, lembrar.checked);
      usarPessoa(r);
      desenharGrade();
      if (depois) depois(); else fechar();
    }, el('p', {}, `Enviamos um código de 6 números para ${email}. Abra seu e-mail e digite o código aqui. Se não achar, olhe na pasta `,
      el('strong', {}, el('span', { class: 'junto' }, 'Lixo Eletrônico'), ' ', el('span', { class: 'junto' }, '(Spam/Junk Email)')), '.'),
    el('label', {}, 'Código', campo),
    el('label', { class: 'linha' }, lembrar, `Manter conectado neste aparelho por ${DIAS_CONECTADO} dias`),
    el('p', { class: 'dica' }, 'Em computador compartilhado, deixe desmarcado: o acesso termina quando você fecha a página.')));
  }

  function diasUteisAte(data) {
    let n = 0;
    for (let d = somar(hoje(), 1); d <= data; d = somar(d, 1)) if (diaDaSemana(d) % 6) n++;
    return n;
  }

  function janelaReservar() {
    if (!estado.pessoa) return janelaEntrar(janelaReservar);
    const itens = itensEscolhidos();
    if (!itens.length) return fechar();
    const { antecedencia, semestres } = estado.agenda;
    const semestre = semestres.find((s) => s.inicio <= itens[0].data && itens[0].data <= s.fim);
    const ate = el('input', { name: 'repetirAte', type: 'date', min: itens.at(-1).data, max: semestre?.fim, value: semestre?.fim });
    const campoAte = el('label', { hidden: true }, el('span', {}, 'Repetir até ', el('small', {}, '(já está no fim do semestre)')), ate);
    const mudarRepeticao = () => { campoAte.hidden = !repetir.checked; ate.required = repetir.checked; };
    const semanal = estado.modo === 'semanal';
    const umaVez = el('input', { type: 'radio', name: 'repetir', value: 'nao', checked: !semanal, onchange: mudarRepeticao });
    const repetir = el('input', { type: 'radio', name: 'repetir', value: 'sim', checked: semanal, onchange: mudarRepeticao });
    mudarRepeticao();
    const rotuloNome = el('span', {}, 'Nome da disciplina');
    const nome = el('input', { name: 'disciplina', required: true, maxlength: '120', placeholder: 'Ex.: Estatística Computacional' });
    const tipo = (valor, texto, exemplo) => el('label', { class: 'opcao' }, el('input', {
      type: 'radio', name: 'tipo', value: valor, checked: valor === 'disciplina',
      onchange: () => { rotuloNome.textContent = `Nome da ${valor}`; nome.placeholder = exemplo; nome.focus(); },
    }), texto);
    let pular = false;

    const f = formulario('Confirmar reserva', async (d) => {
      try {
        const r = await api('reservar', {
          itens, tipo: d.tipo, disciplina: d.disciplina, usuarios: Number(d.usuarios), software: d.software,
          repetirAte: repetir.checked ? d.repetirAte : undefined, pularConflitos: pular,
        });
        estado.escolha.clear();
        receber(r);
        janelaPronto(r);
      } catch (x) {
        if (x.entrar) return janelaEntrar(janelaReservar);
        if (!x.conflitos) throw x;
        const lista = x.conflitos.map((c) => `${curta(c.data)} (${c.motivo})`).join(', ');
        const botao = f.querySelector('.forte');
        if (x.livres) { pular = true; botao.textContent = `Reservar só as datas livres (${x.livres})`; }
        throw new Error(`${x.message} ${lista}.`);
      } finally { if (!estado.escolha.size) desenharSelecao(); }
    },
    el('ul', { class: 'itens' }, ...itens.map((i) => el('li', {}, descrever(i)))),
    diasUteisAte(itens[0].data) < antecedencia.dias && el('p', { class: 'nota' },
      `Faltam menos de ${antecedencia.dias} dias úteis. Se precisar de instalação de software, fale antes com o técnico.`),
    el('fieldset', {}, el('legend', {}, 'A reserva é para:'), el('div', { class: 'opcoes' },
      tipo('disciplina', 'Disciplina', 'Ex.: Estatística Computacional'), tipo('atividade', 'Outra atividade', 'Ex.: Minicurso de R'))),
    el('label', {}, rotuloNome, nome),
    el('label', {}, 'Quantas pessoas, mais ou menos?', el('input', { name: 'usuarios', type: 'number', inputmode: 'numeric', min: '1', max: '200', required: true })),
    el('fieldset', {}, el('legend', {}, 'Quando?'),
      el('label', { class: 'linha' }, umaVez, itens.length > 1 ? 'Só nestes dias' : 'Só neste dia'),
      el('label', { class: 'linha' }, repetir, 'Toda semana, no mesmo dia e horário')),
    campoAte,
    el('label', {}, el('span', {}, 'Precisa de algum programa? ', el('small', {}, '(opcional)')), el('input', { name: 'software', maxlength: '300', placeholder: 'Ex.: R, Python' })));
    // Mudou a data final, os conflitos precisam ser conferidos de novo.
    f.addEventListener('change', () => { pular = false; f.querySelector('.forte').textContent = 'Confirmar reserva'; });
    abrir('Reservar o laboratório', f);
  }

  function janelaPronto(r) {
    abrir('Reserva confirmada', el('div', { class: 'texto' },
      el('ul', { class: 'itens' }, ...r.criadas.map((c) => el('li', {}, descrever(c)))),
      r.pulados.length > 0 && el('p', { class: 'nota' }, 'Datas não reservadas: ' + r.pulados.map((p) => `${curta(p.data)} (${p.motivo})`).join(', ') + '.'),
      el('p', {}, 'A confirmação também vai para o seu e-mail.'),
      fim(el('div', { class: 'acoes' }, el('button', { type: 'button', class: 'forte', onclick: fechar }, 'Fechar')))));
  }

  function janelaMinhas() {
    const reservas = estado.minhas;
    abrir('Minhas reservas', reservas.length
        ? el('ul', { class: 'itens' }, ...reservas.map((r) => el('li', {},
          el('span', {}, r.disciplina, el('small', {}, descrever(r))),
          el('button', { type: 'button', class: 'perigo', onclick: () => janelaCancelar(r, r.disciplina, janelaMinhas) }, 'Cancelar'))))
        : el('p', {}, 'Você não tem reservas futuras. Para fazer uma, toque nos horários livres da agenda.'));
  }

  const janelaReserva = (data, o) => janelaCancelar({ id: o.id, data, periodos: o.periodos }, `${o.titulo}, ${o.professor}`, fechar);

  function janelaCancelar(r, titulo, depois) {
    const erro = el('p', { class: 'erro', role: 'alert', hidden: true });
    const cancelar = (serie) => async (e) => {
      const botoes = e.currentTarget.parentElement.querySelectorAll('button');
      botoes.forEach((b) => { b.disabled = true; });
      try {
        receber(await api('cancelar', { id: r.id, serie }));
        depois();
      } catch (x) {
        erro.textContent = x.message;
        erro.hidden = false;
        botoes.forEach((b) => { b.disabled = false; });
      }
    };
    abrir('Cancelar reserva', el('div', { class: 'texto' }, el('p', {}, el('strong', {}, titulo)), el('p', {}, descrever(r)), erro,
      el('div', { class: 'acoes' },
        el('button', { type: 'button', class: 'perigo', onclick: cancelar(false) }, 'Cancelar este dia'),
        el('button', { type: 'button', class: 'perigo', onclick: cancelar(true) }, 'Cancelar este e os próximos'),
        el('button', { type: 'button', class: 'leve', onclick: depois }, 'Manter'))));
  }

  /* ---------- Mensagens ao laboratório ---------- */

  /** O formulário aparece quando o sistema publicado avisa que recebe mensagens. Até lá, a página mostra o e-mail. */
  function desenharMensagens() {
    const limites = estado.agenda.mensagens;
    if (!limites || $('mensagem').dataset.pronto) return;
    $('mensagem').dataset.pronto = 'sim';
    $('fale-pontos').hidden = false;
    $('mensagem').replaceChildren(formularioMensagem(limites));
  }

  function formularioMensagem(limites) {
    const opcao = (grupo, valor, texto) => el('label', { class: 'opcao' },
      el('input', { type: 'radio', name: grupo, value: valor, required: true }), texto);
    const deNovo = () => {
      $('mensagem').replaceChildren(formularioMensagem(limites));
      $('mensagem').querySelector('input').focus();
    };
    return formulario('Enviar mensagem', async (d) => {
      // Sem o token: a mensagem não leva a identidade de quem está conectado.
      await api('mensagem', { ...d, token: undefined });
      const pronto = el('div', { class: 'recebida', role: 'status', tabindex: '-1' },
        el('strong', {}, 'Mensagem enviada'),
        el('p', {}, 'Obrigado. Ela já está com a coordenação do laboratório.'),
        el('button', { type: 'button', class: 'leve', onclick: deNovo }, 'Enviar outra mensagem'));
      $('mensagem').replaceChildren(pronto);
      pronto.focus();
    },
    el('fieldset', {}, el('legend', {}, 'Sobre o que é?'), el('div', { class: 'opcoes tres' },
      opcao('tipo', 'problema', 'Problema'), opcao('tipo', 'reclamacao', 'Reclamação'), opcao('tipo', 'sugestao', 'Sugestão'))),
    el('fieldset', {}, el('legend', {}, 'Você é:'), el('div', { class: 'opcoes tres' },
      opcao('vinculo', 'estudante', 'Estudante'), opcao('vinculo', 'docente', 'Docente'), opcao('vinculo', 'outro', 'Outro'))),
    el('label', {}, 'Sua mensagem', el('textarea', {
      name: 'texto', rows: '5', required: true, minlength: String(limites.minimo), maxlength: String(limites.maximo),
      placeholder: 'Conte o que aconteceu. Se for em um computador, diga qual.',
    })),
    el('label', {}, el('span', {}, 'Seu nome ', el('small', {}, '(opcional)')),
      el('input', { name: 'nome', autocomplete: 'name', maxlength: '80' })),
    el('label', {}, el('span', {}, 'Seu e-mail ', el('small', {}, '(opcional, para receber resposta)')),
      el('input', { name: 'email', type: 'email', autocomplete: 'email', autocapitalize: 'off', maxlength: '120' })),
    // Campo fora da tela: só um robô preenche, e o sistema descarta o que vier com ele.
    el('div', { class: 'so-robo', 'aria-hidden': 'true' },
      el('label', {}, 'Deixe este campo em branco', el('input', { name: 'referencia', tabindex: '-1', autocomplete: 'off' }))));
  }

  /* ---------- Início ---------- */

  $('fechar').addEventListener('click', fechar);
  $('limpar').addEventListener('click', limparEscolha);
  $('continuar').addEventListener('click', janelaReservar);
  $('anterior').addEventListener('click', () => andar(-1));
  $('proxima').addEventListener('click', () => andar(1));
  $('ir-data').addEventListener('change', (e) => { if (e.target.value && estado.agenda) irPara(e.target.value); });
  document.querySelectorAll('[data-visao]').forEach((b) => b.addEventListener('click', () => escolherVisao(b.dataset.visao)));
  // No celular a agenda abre no dia; no computador, na semana. Depois vale a última visão escolhida.
  const visaoGuardada = localStorage.getItem('labcde-visao');
  estado.visao = visaoGuardada in TITULOS ? visaoGuardada : matchMedia('(max-width: 760px)').matches ? 'dia' : 'semana';
  document.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => escolherModo(b.dataset.modo)));
  escolherModo('datas');

  if (window.LAB_DEMO || window.LAB_CONFIG.api) {
    desenharConta();
    try {
      const guardada = JSON.parse(localStorage.getItem('labcde-agenda'));
      if (guardada && !window.LAB_DEMO) usarAgenda(guardada);
    } catch { localStorage.removeItem('labcde-agenda'); }
    atualizar();
    // Quem volta à página depois de um tempo vê a agenda atual.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !$('janela').open && Date.now() - estado.atualizada > 60000) atualizar();
    });
  } else {
    avisar('As reservas online ainda não foram ativadas. Enquanto isso, fale com a coordenação do laboratório.');
    document.querySelectorAll('.barra, .legenda, .modos, .pergunta, #explicacao').forEach((e) => { e.hidden = true; });
    $('grade').hidden = true;
  }
})();
