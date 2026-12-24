// Letreiro "Agora no laboratório": as manchetes que correm no alto da página, como nos canais de notícias.
// Diz se a sala está livre ou ocupada neste momento, o que vem a seguir e onde o laboratório fica.
// Lê a agenda que js/app.js já recebeu e mostra só o que a agenda mostra a qualquer visitante.
(() => {
  'use strict';

  /* ---------- As manchetes (sem tela: é o que os testes conferem) ---------- */

  const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const INTERVALO = 20; // minutos: horários separados só por um intervalo contam como seguidos
  const minutos = (hora) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
  const somar = (data, n) => { const d = new Date(data + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const diaDaSemana = (data) => new Date(data + 'T00:00:00Z').getUTCDay();
  const curta = (data) => data.slice(8) + '/' + data.slice(5, 7);
  const enumerar = (itens) => (itens.length < 2 ? itens.join('') : itens.slice(0, -1).join(', ') + ' e ' + itens[itens.length - 1]);
  const quem = (o) => o.titulo + (o.professor ? `, com ${o.professor}` : '');

  /** Junta horários seguidos em faixas, em ordem: [{ inicio, fim }]. */
  function faixas(periodos) {
    const saida = [];
    for (const p of [...periodos].sort((a, b) => a.inicio.localeCompare(b.inicio))) {
      const ultima = saida[saida.length - 1];
      if (ultima && minutos(p.inicio) - minutos(ultima.fim) <= INTERVALO) { if (p.fim > ultima.fim) ultima.fim = p.fim; }
      else saida.push({ inicio: p.inicio, fim: p.fim });
    }
    return saida;
  }

  /** Cada aula, reserva ou fechamento de um dia, do começo ao fim: [{ inicio, fim, o }]. */
  function blocos(agenda, dia) {
    const porId = new Map(agenda.periodos.map((p) => [p.id, p]));
    return dia.ocupacoes
      .flatMap((o) => faixas(o.periodos.map((id) => porId.get(id)).filter(Boolean)).map((f) => ({ ...f, o })))
      .sort((a, b) => a.inicio.localeCompare(b.inicio));
  }

  const fechadoODiaTodo = (agenda, dia) => dia.ocupacoes.find((o) => o.tipo === 'bloqueio' && o.periodos.length >= agenda.periodos.length);

  /**
   * As manchetes de um momento. "agora" vem como 'AAAA-MM-DD HH:MM', no horário de Brasília.
   * Devolve [{ selo, texto, tom, href }]; a lista vazia quer dizer que a agenda não serve para este momento.
   */
  function manchetes(agenda, agora) {
    if (!agenda || !Array.isArray(agenda.dias) || !Array.isArray(agenda.periodos) || !agenda.periodos.length) return [];
    const data = agora.slice(0, 10), hora = agora.slice(11, 16);
    const semestres = agenda.semestres || [];
    const letivo = semestres.some((s) => s.inicio <= data && data <= s.fim);
    const dia = agenda.dias.find((d) => d.data === data);
    const lista = [];
    const por = (selo, texto, tom = '') => lista.push({ selo, texto, tom, href: '#agenda' });

    let hoje = [], fechado = null;
    if (dia) {
      hoje = blocos(agenda, dia);
      fechado = fechadoODiaTodo(agenda, dia);
      const abre = agenda.periodos.reduce((m, p) => (p.inicio < m ? p.inicio : m), '99:99');
      const fecha = agenda.periodos.reduce((m, p) => (p.fim > m ? p.fim : m), '00:00');
      const atual = hoje.find((b) => b.inicio <= hora && hora < b.fim);
      const depois = hoje.find((b) => b.inicio > hora);
      if (fechado) por('Fechado hoje', fechado.titulo || 'Laboratório fechado', 'fechado');
      else if (atual && atual.o.tipo === 'bloqueio') por('Fechado agora', `${atual.o.titulo || 'Laboratório fechado'}, até as ${atual.fim}`, 'fechado');
      else if (atual) por('Ocupado agora', `${quem(atual.o)}, até as ${atual.fim}`, 'ocupado');
      else if (hora >= abre && hora < fecha) por('Livre agora', depois ? `Sem aula nem reserva até as ${depois.inicio}` : 'Sem aula nem reserva até o fim do dia', 'livre');
      else por('Agora', 'Fora do horário de aulas');
    } else if (letivo && diaDaSemana(data) === 0) {
      por('Hoje', 'Domingo, sem aulas no laboratório');
    } else if (letivo) {
      return []; // um dia letivo que a agenda não traz: ela é de outro dia, e é melhor calar do que errar
    } else {
      por('Agora', 'Fora do período letivo');
      const proximo = semestres.map((s) => s.inicio).filter((inicio) => inicio > data).sort()[0];
      if (proximo) por('Próximo semestre', `Começa ${DIAS[diaDaSemana(proximo)]}, ${curta(proximo)}/${proximo.slice(0, 4)}`);
    }

    // O que vem a seguir: ainda hoje ou, se o dia acabou, no próximo dia com aula ou reserva.
    const seguinte = !fechado && hoje.find((b) => b.inicio > hora && b.o.tipo !== 'bloqueio');
    if (seguinte) {
      por('A seguir', `${seguinte.inicio} · ${quem(seguinte.o)}`);
    } else {
      for (const d of agenda.dias.filter((x) => x.data > data).sort((a, b) => a.data.localeCompare(b.data))) {
        const primeiro = !fechadoODiaTodo(agenda, d) && blocos(agenda, d).find((b) => b.o.tipo !== 'bloqueio');
        if (!primeiro) continue;
        const quando = d.data === somar(data, 1) ? 'amanhã' : `${DIAS[diaDaSemana(d.data)]}, ${curta(d.data)}`;
        por(primeiro.o.tipo === 'reserva' ? 'Próxima reserva' : 'Próxima aula', `${quando}, às ${primeiro.inicio} · ${quem(primeiro.o)}`);
        break;
      }
    }

    if (dia && !fechado) {
      const restantes = hoje.filter((b) => b.o.tipo !== 'bloqueio' && b.fim > hora);
      if (restantes.length >= 2) {
        por('Hoje', restantes.slice(0, 4).map((b) => `${b.inicio} ${b.o.titulo}`).join(' · ') + (restantes.length > 4 ? ` · e mais ${restantes.length - 4}` : ''));
      }
      // Os horários que ainda dá para reservar hoje (com o dia inteiro livre, a primeira manchete já diz tudo).
      const porId = new Map(agenda.periodos.map((p) => [p.id, p]));
      const tomados = dia.ocupacoes.flatMap((o) => o.periodos.map((id) => porId.get(id)).filter(Boolean));
      const livres = agenda.periodos.filter((p) => p.inicio > hora && !tomados.some((q) => q.inicio < p.fim && p.inicio < q.fim));
      if (hoje.length && livres.length) por('Livre hoje', enumerar(faixas(livres).map((f) => `das ${f.inicio} às ${f.fim}`)));
    }
    return lista;
  }

  if (typeof window !== 'undefined') window.LAB_LETREIRO = { manchetes, faixas };
  if (typeof document === 'undefined') return;

  /* ---------- A faixa na página ---------- */

  const caixa = document.getElementById('letreiro'), fita = document.getElementById('letreiro-fita');
  if (!caixa || !fita) return;
  const janela = fita.parentElement, relogio = document.getElementById('letreiro-hora'), pausa = document.getElementById('letreiro-pausa');
  const VELOCIDADE = 62; // pixels por segundo
  const agoraEmBrasilia = () => new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).slice(0, 16);
  const h = (tag, props = {}, ...filhos) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) if (v) e.setAttribute(k, v);
    e.append(...filhos);
    return e;
  };

  /** O que não depende da agenda: onde o laboratório fica, o computador do dia e como avisar um defeito. */
  function fixas(data) {
    const lista = [{ selo: 'Onde fica', texto: 'Bloco 1J, sala 110', href: '#laboratorio' }];
    const nomes = window.LAB_HOMENAGEADOS || {};
    const comNome = (window.LAB_MAQUINAS?.maquinas || []).filter((m) => nomes[m.numero]);
    if (comNome.length) {
      // Um computador por dia, em rodízio: o link abre a ficha de quem dá nome a ele.
      const m = comNome[Math.floor(Date.parse(data + 'T00:00:00Z') / 864e5) % comNome.length];
      lista.push({ selo: /^\d+$/.test(m.numero) ? `Computador ${m.numero}` : 'Computador do professor', texto: `${nomes[m.numero].nome}. ${nomes[m.numero].feito}`, href: `#pc-${m.numero}` });
    }
    lista.push({ selo: 'Algo com defeito?', texto: 'Avise em Fale com o laboratório', href: '#fale' });
    return lista;
  }

  const item = (m) => h('li', {}, h('a', { href: m.href }, h('span', { class: 'letreiro-etiqueta' + (m.tom ? ' ' + m.tom : '') }, m.selo), h('span', { class: 'letreiro-texto' }, m.texto)));

  /** Repete a lista até cobrir a tela, para a fita emendar no próprio começo sem deixar buraco. */
  function ajustar() {
    const primeira = fita.firstElementChild;
    if (!primeira) return;
    const largura = primeira.getBoundingClientRect().width;
    if (!largura) return;
    const copias = Math.ceil(janela.clientWidth / largura) + 1;
    while (fita.children.length > copias) fita.lastElementChild.remove();
    while (fita.children.length < copias) {
      const copia = primeira.cloneNode(true);
      copia.setAttribute('aria-hidden', 'true'); // quem ouve a página ouve a lista uma vez só
      copia.inert = true;
      fita.append(copia);
    }
    fita.style.setProperty('--passo', `-${largura}px`);
    fita.style.setProperty('--duracao', `${Math.max(10, largura / VELOCIDADE).toFixed(1)}s`);
  }

  let mostrado = '';
  function desenhar() {
    const agora = agoraEmBrasilia();
    if (relogio) { relogio.dateTime = agora.replace(' ', 'T'); relogio.textContent = agora.slice(11); }
    const lista = [...manchetes(window.LAB_AGENDA, agora), ...fixas(agora.slice(0, 10))];
    const texto = JSON.stringify(lista);
    if (texto === mostrado) return; // nada mudou: a fita segue correndo de onde está
    mostrado = texto;
    fita.replaceChildren(h('ul', {}, ...lista.map(item)));
    ajustar();
  }

  // O letreiro para com o mouse em cima, com o foco do teclado e no botão de pausa, que vale para as próximas visitas.
  function pausar(sim) {
    caixa.classList.toggle('parado', sim);
    pausa.setAttribute('aria-pressed', String(sim));
    pausa.setAttribute('aria-label', sim ? 'Retomar o letreiro' : 'Pausar o letreiro');
    try { if (sim) localStorage.setItem('labcde-letreiro', 'parado'); else localStorage.removeItem('labcde-letreiro'); } catch { /* sem espaço: vale só nesta visita */ }
  }
  if (pausa) {
    pausa.addEventListener('click', () => pausar(!caixa.classList.contains('parado')));
    let guardado = null;
    try { guardado = localStorage.getItem('labcde-letreiro'); } catch { /* sem acesso: começa correndo */ }
    if (guardado === 'parado') pausar(true);
  }
  // Com o foco em uma manchete, a fita volta ao começo e a manchete é trazida para dentro da faixa.
  fita.addEventListener('focusin', (e) => {
    fita.classList.add('com-foco');
    e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  fita.addEventListener('focusout', (e) => {
    if (fita.contains(e.relatedTarget)) return;
    fita.classList.remove('com-foco');
    janela.scrollLeft = 0;
  });

  document.addEventListener('labcde:agenda', desenhar);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) desenhar(); });
  setInterval(desenhar, 15000); // a hora passa: a aula acaba, a seguinte começa
  new ResizeObserver(ajustar).observe(janela);
  document.fonts?.ready.then(ajustar); // a largura muda quando a fonte da página termina de carregar
  desenhar();
})();
