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
