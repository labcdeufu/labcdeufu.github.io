// Computadores do laboratório, para o mapa da sala (js/mapa.js).
//
// PROVISÓRIO: a contagem (7 por bancada) e a numeração abaixo ainda não foram conferidas na sala, e não
// há situação nem configuração de máquina nenhuma. Enquanto "provisorio" for true, a página avisa isso.
// Depois do inventário, este arquivo é gerado por ferramentas/gerar-maquinas.mjs, já com esses dados.
//
// Cada máquina tem:
//   numero    o que aparece no quadrinho do mapa (e na etiqueta da máquina)
//   bancada   A, B, C ou D, da esquerda para a direita de quem olha dos quadros para as janelas;
//             P é a mesa do professor
//   lugar     1 a 7, contando a partir das janelas (a mesa do professor não tem lugar)
// e, quando vier do inventário:
//   nome      nome da máquina na rede
//   situacao  'ok' ou 'manutencao'; em manutenção, "aviso" diz o que houve
//   modelo, processador, memoria, disco, sistema   a configuração
window.LAB_MAQUINAS = (() => {
  const maquinas = [];
  for (const bancada of ['A', 'B', 'C', 'D']) {
    for (let lugar = 1; lugar <= 7; lugar++) maquinas.push({ numero: maquinas.length + 1, bancada, lugar });
  }
  maquinas.push({ numero: 'P', bancada: 'P' });
  return { provisorio: true, maquinas };
})();
