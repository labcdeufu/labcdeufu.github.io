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
