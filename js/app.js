(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const estado = {
    semana: null, agenda: null, dias: new Map(), visivel: 0, escolha: new Map(), pedido: 0, modo: 'datas', atualizada: 0,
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

  /** Recebe a agenda inteira de uma vez. Trocar de semana não consulta o servidor. */
  function usarAgenda(agenda) {
    const primeira = !estado.agenda;
    estado.agenda = agenda;
    estado.dias = new Map(agenda.dias.map((d) => [d.data, d]));
    if (primeira) {
      // Fora do período letivo, abre no início do próximo semestre.
      const dia = hoje();
      const dentro = agenda.semestres.some((s) => s.inicio <= dia && dia <= s.fim);
      const proximo = agenda.semestres.map((s) => s.inicio).filter((i) => i > dia).sort()[0];
      estado.visivel = dentro ? Math.min((diaDaSemana(dia) + 6) % 7, 5) : 0;
      estado.semana = segundaDe(!dentro && proximo ? proximo : dia);
    }
    // Um horário escolhido pode ter sido ocupado por outra pessoa.
    for (const [chave, e] of estado.escolha) if (ocupacaoEm(diaDe(e.data), periodo(e.periodo))) estado.escolha.delete(chave);
    desenharGrade();
    desenharSelecao();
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
  const diasDaSemana = () => [0, 1, 2, 3, 4, 5].map((i) => diaDe(somar(estado.semana, i)));

  function irPara(semana) {
    estado.semana = semana;
    desenharGrade();
  }

  function avisar(texto) {
    $('aviso-agenda').textContent = texto;
    $('aviso-agenda').hidden = !texto;
  }

  function desenharGrade() {
    const { periodos, semestres } = estado.agenda;
    const dias = diasDaSemana();
    const ultimo = semestres.map((s) => s.fim).sort().at(-1);
    $('anterior').disabled = estado.semana <= segundaDe(hoje());
    $('proxima').disabled = !ultimo || estado.semana >= segundaDe(ultimo);
    $('ir-data').min = hoje();
    $('ir-data').max = ultimo || '';
    $('fora-periodo').hidden = dias.some((d) => d.semestre);
    $('titulo-semana').textContent = tituloSemana(estado.semana);
    $('ir-data').value = estado.semana;
    const classe = (i) => (i === estado.visivel ? 'visivel' : '');

    $('abas-dias').replaceChildren(...dias.map((d, i) => el('button', {
      type: 'button', 'aria-pressed': String(i === estado.visivel), 'aria-label': `${DIAS[i + 1]}, ${curta(d.data)}`,
      onclick: () => { estado.visivel = i; desenharGrade(); $('abas-dias').children[i].focus(); },
    }, DIAS[i + 1].slice(0, 3), el('small', {}, d.data.slice(8)))));

    const cabeca = el('tr', {}, el('th', { class: 'hora', scope: 'col' }, 'Horário'), ...dias.map((d, i) => el('th', {
      scope: 'col', 'data-dia': String(i), class: `${classe(i)} ${d.data === hoje() ? 'hoje' : ''}`,
    }, DIAS[i + 1], el('small', {}, curta(d.data) + (d.reposicao ? `, aulas de ${d.reposicao}` : '')))));

    const corpo = el('tbody');
    periodos.forEach((p, n) => {
      const novoTurno = !n || periodos[n - 1].turno !== p.turno;
      if (novoTurno) corpo.append(el('tr', { class: 'turno' }, el('th', { colspan: '7', scope: 'colgroup' }, p.turno)));
      corpo.append(el('tr', {}, el('th', { class: 'hora', scope: 'row' }, `${p.inicio} às ${p.fim}`),
        ...dias.map((d, i) => celula(d, p, novoTurno ? null : periodos[n - 1], i, classe(i)))));
    });
    $('grade').replaceChildren(el('table', {}, el('thead', {}, cabeca), corpo));
  }

  const ocupacaoEm = (dia, p) => dia.ocupacoes.find((o) => o.periodos.some((id) => sobrepoe(periodo(id), p)));

  function celula(dia, p, anterior, i, visivel) {
    const o = ocupacaoEm(dia, p);
    const td = (classe, ...f) => el('td', { 'data-dia': String(i), class: `${classe} ${visivel}` }, ...f);
    const onde = `${DIAS[i + 1]}, ${curta(dia.data)}, ${p.inicio}`;
    if (o) {
      const minha = estado.minhas.some((m) => m.id === o.id);
      const tipo = minha ? 'minha' : o.tipo;
      const segue = anterior && ocupacaoEm(dia, anterior) === o;
      const texto = segue ? [] : [o.titulo, o.professor && el('small', {}, o.professor)];
      if (o.tipo === 'reserva' && (minha || estado.pessoa?.coordenador)) {
        return td(tipo + (segue ? ' segue' : ''), el('button', {
          type: 'button', class: 'ocupada', 'aria-label': `${onde}: ${o.titulo}, ${o.professor}. Ver reserva`,
          onclick: () => janelaReserva(dia.data, o),
        }, ...texto));
      }
      return td(tipo + (segue ? ' segue' : ''), el('div', { class: 'ocupada', title: o.titulo }, ...texto));
    }
    if (!dia.semestre || `${dia.data} ${p.inicio}` <= agora()) return td('fora');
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
    datas: 'Toque em todos os horários que quiser. Você pode mudar de dia e de semana e continuar escolhendo. No fim, toque em Continuar.',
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
  }
  const fechar = () => $('janela').close();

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
    }, ...campos, erro, el('div', { class: 'acoes' }, enviarBotao));
    return f;
  }

  function janelaEntrar(depois) {
    abrir('Entrar', formulario('Enviar código', async ({ email }) => {
      await api('pedirCodigo', { email });
      janelaCodigo(email, depois);
    }, el('p', {}, 'Você não precisa de senha. Digite seu e-mail e vamos enviar um código para ele.'),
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
    }, el('p', {}, `Enviamos um código de 6 números para ${email}. Abra seu e-mail e digite o código aqui. Se não achar, olhe no spam.`),
    el('label', {}, 'Código', campo),
    el('label', { class: 'linha' }, lembrar, 'Manter conectado neste aparelho')));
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
      el('div', { class: 'acoes' }, el('button', { type: 'button', class: 'forte', onclick: fechar }, 'Fechar'))));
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

  /* ---------- Início ---------- */

  $('fechar').addEventListener('click', fechar);
  $('limpar').addEventListener('click', limparEscolha);
  $('continuar').addEventListener('click', janelaReservar);
  $('anterior').addEventListener('click', () => estado.agenda && irPara(somar(estado.semana, -7)));
  $('proxima').addEventListener('click', () => estado.agenda && irPara(somar(estado.semana, 7)));
  $('ir-data').addEventListener('change', (e) => {
    if (!e.target.value || !estado.agenda) return;
    estado.visivel = Math.min((diaDaSemana(e.target.value) + 6) % 7, 5);
    irPara(segundaDe(e.target.value));
  });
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
