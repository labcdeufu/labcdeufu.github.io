/* Imitação mínima dos serviços do Google usados por backend/Code.gs.
   Serve aos testes e à demonstração. Nada é enviado nem gravado fora da memória. */
(function (raiz) {
  raiz.criarGoogleFalso = function (opcoes) {
    const agora = opcoes.agora || (() => new Date());
    const emails = [];
    const cache = new Map();
    const props = new Map();
    const abas = new Map();
    const pedidos = [];
    const dialogos = [];
    const menus = [];
    let travado = false;

    // Janelas da planilha: opcoes.responder(tipo, texto) diz o que a pessoa faz em cada uma.
    const ui = {
      ButtonSet: { OK: 'OK', OK_CANCEL: 'OK_CANCEL', YES_NO: 'YES_NO' },
      Button: { OK: 'ok', CANCEL: 'cancel', YES: 'yes', NO: 'no', CLOSE: 'close' },
      createMenu(nome) {
        const menu = { nome, itens: [], addItem(texto, funcao) { menu.itens.push([texto, funcao]); return menu; }, addToUi() { menus.push(menu); } };
        return menu;
      },
      alert(titulo, texto) {
        dialogos.push(texto);
        const r = opcoes.responder ? opcoes.responder('alerta', texto) : undefined;
        return r === undefined ? ui.Button.OK : r;
      },
      prompt(titulo, texto) {
        dialogos.push(texto);
        const r = opcoes.responder ? opcoes.responder('pergunta', texto) : undefined;
        const cancelou = r === undefined || r === null;
        return { getSelectedButton: () => (cancelou ? ui.Button.CANCEL : ui.Button.OK), getResponseText: () => (cancelou ? '' : r) };
      },
    };

    function criarAba() {
      let dados = [];
      const faixa = (l, c, nl = 1, nc = 1) => ({
        setNumberFormat() { return this; },
        setValue(v) { return this.setValues([[v]]); },
        setValues(v) {
          if (v.length !== nl || v.some((x) => x.length !== nc)) throw new Error('Tamanho da faixa incorreto');
          v.forEach((linha, i) => linha.forEach((x, j) => {
            while (dados.length < l + i) dados.push([]);
            dados[l - 1 + i][c - 1 + j] = x;
          }));
          return this;
        },
      });
      return {
        getRange: faixa, setFrozenRows() {}, getMaxRows: () => 1000, insertRowsAfter() {},
        getLastRow: () => dados.length,
        getDataRange: () => ({ getValues: () => dados.map((l) => Array.from(l, (x) => (x === undefined ? '' : x))) }),
      };
    }
    const planilha = {
      getId: () => 'planilha', getUrl: () => 'planilha-em-memoria', setSpreadsheetTimeZone() {},
      getSheetByName: (n) => abas.get(n) || null,
      insertSheet(n) { abas.set(n, criarAba()); return abas.get(n); },
    };
    // Outras planilhas da conta: o script cria com create() e reabre com openById().
    // opcoes.semAcesso(id) imita uma planilha apagada ou de outra conta.
    const arquivos = new Map();
    function criarArquivo(nome) {
      const id = 'arquivo-' + (arquivos.size + 1);
      const lista = [];
      const novaAba = (n) => {
        const aba = Object.assign(criarAba(), { nome: n, getName: () => aba.nome, setName(x) { aba.nome = x; return aba; } });
        lista.push(aba);
        return aba;
      };
      novaAba('Página1');
      const arquivo = {
        nome, getId: () => id, getName: () => nome, getUrl: () => 'https://planilhas.exemplo/' + id, setSpreadsheetTimeZone() {},
        getSheets: () => lista.slice(), getSheetByName: (n) => lista.find((a) => a.nome === n) || null, insertSheet: novaAba,
      };
      arquivos.set(id, arquivo);
      return arquivo;
    }
    function abrirArquivo(id) {
      if (!arquivos.has(id) || (opcoes.semAcesso && opcoes.semAcesso(id))) throw new Error('Sem acesso ao documento ' + id);
      return arquivos.get(id);
    }
    class DataFalsa extends Date {
      constructor(...a) { if (a.length) super(...a); else super(agora().getTime()); }
      static now() { return agora().getTime(); }
    }
    // Resumo simples: suficiente para a imitação, não para produção.
    const resumo = (s) => { let h = 5381; for (const ch of s) h = (h * 33 + ch.codePointAt(0)) >>> 0; return h + ':' + s.length; };

    return {
      emails, planilha, arquivos, pedidos, dialogos, menus, propriedades: props,
      globais: {
        Date: DataFalsa,
        SpreadsheetApp: { getActiveSpreadsheet: () => planilha, flush() {}, getUi: () => ui, create: criarArquivo, openById: abrirArquivo },
        // Nenhum pedido sai de verdade: opcoes.buscar(url, opcoes) faz o papel do outro servidor.
        UrlFetchApp: {
          fetch(url, o) {
            pedidos.push({ url, opcoes: o });
            const r = opcoes.buscar ? opcoes.buscar(url, o) : { status: 500, corpo: '' };
            return { getResponseCode: () => r.status, getContentText: () => (typeof r.corpo === 'string' ? r.corpo : JSON.stringify(r.corpo)) };
          },
        },
        PropertiesService: {
          getScriptProperties: () => ({
            getProperty: (k) => props.get(k) ?? null, setProperty: (k, v) => props.set(k, v),
            deleteProperty: (k) => props.delete(k), getProperties: () => Object.fromEntries(props),
          }),
        },
        CacheService: {
          getScriptCache: () => ({
            get(k) { const x = cache.get(k); return x && x.ate > agora().getTime() ? x.v : null; },
            put(k, v, s) { cache.set(k, { v, ate: agora().getTime() + s * 1000 }); },
            remove: (k) => cache.delete(k),
          }),
        },
        LockService: {
          getScriptLock: () => ({
            tryLock() { if (travado) return false; travado = true; return true; },
            releaseLock() { travado = false; },
          }),
        },
        MailApp: { getRemainingDailyQuota: () => (opcoes.cota ? opcoes.cota() : 100), sendEmail(m) { if (opcoes.falharEmail && opcoes.falharEmail()) throw new Error('cota'); emails.push(m); } },
        Session: { getEffectiveUser: () => ({ getEmail: () => 'coordenacao@exemplo.br' }) },
        ContentService: {
          MimeType: { JSON: 'json' },
          createTextOutput: (t) => ({ setMimeType() { return this; }, getContent: () => t }),
        },
        Utilities: {
          getUuid: () => raiz.crypto.randomUUID(),
          DigestAlgorithm: { SHA_256: 'sha256' },
          computeDigest: (_, s) => resumo(s), base64Encode: String, base64Decode: String,
          base64DecodeWebSafe: (s) => raiz.atob(String(s).replace(/-/g, '+').replace(/_/g, '/')),
          newBlob: (t) => ({ getBytes: () => t, getDataAsString: () => t }), gzip: (b) => b, ungzip: (b) => b,
          formatDate(d, fuso, formato) {
            const s = new Date(d.getTime()).toLocaleString('sv-SE', { timeZone: fuso });
            if (formato === 'HH:mm') return s.slice(11, 16);
            return formato === 'yyyy-MM-dd' ? s.slice(0, 10) : s.slice(0, 16);
          },
        },
        Logger: { log() {} },
        console: opcoes.console || raiz.console,
      },
    };
  };

  /** Carrega o Code.gs com os serviços falsos e devolve uma função api(pedido). */
  raiz.carregarBackend = function (codigo, falso) {
    const nomes = Object.keys(falso.globais);
    const fabrica = new Function(...nomes, codigo +
      '\nreturn { configurar, doPost, onEdit, menu: { onOpen, conectarEmail, testarEmail, desconectarEmail, planilhaDeMensagens } };');
    const b = fabrica(...nomes.map((n) => falso.globais[n]));
    b.configurar();
    b.configurar(); // repetir não pode duplicar nada
    raiz.simularEdicao = b.onEdit;
    const api = (pedido) => JSON.parse(b.doPost({ postData: { contents: JSON.stringify(pedido) } }).getContent());
    api.menu = b.menu; // o que a coordenação aciona pelo menu da planilha
    return api;
  };
})(globalThis);
