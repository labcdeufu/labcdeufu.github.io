// Gera js/maquinas.js a partir do inventário coletado na sala (pasta inventario-maquinas, fora do site).
// Uso: node ferramentas/gerar-maquinas.mjs caminho/do/inventario.csv [saida.js]
//
// Do inventário, só vão para o site: número, nome, lugar na sala, modelo, processador, memória, disco
// e sistemas. Número de série, patrimônio, endereço de rede e observações do técnico ficam de fora.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const BANCADAS = ['A', 'B', 'C', 'D'];
// O que a placa devolve quando o fabricante não preencheu o campo.
const VAZIO = /^(to be filled by o\.?e\.?m\.?|default string|system serial number|system product name|system manufacturer|system version|not specified|not applicable|none|n\/a|unknown|invalid|0+)$/i;
const util = (v) => (VAZIO.test(v) ? '' : v);
const onde = (m) => (m.bancada === 'P' ? 'mesa do professor' : `bancada ${m.bancada}, lugar ${m.lugar}`);

/** Lê o CSV dos scripts: campos separados por ponto e vírgula, entre aspas, com ou sem a marca de UTF-8. */
export function lerCsv(texto) {
  const linhas = [];
  let campo = '';
  let linha = [];
  let aspas = false;
  const fechar = () => {
    linha.push(campo);
    campo = '';
    if (linha.some((v) => v !== '')) linhas.push(linha);
    linha = [];
  };
  const t = texto.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c !== '"') campo += c;
      else if (t[i + 1] === '"') { campo += '"'; i++; } else aspas = false;
    } else if (c === '"') aspas = true;
    else if (c === ';') { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      fechar();
    } else campo += c;
  }
  fechar();
  const [colunas = [], ...resto] = linhas;
  return resto.map((valores) => Object.fromEntries(colunas.map((nome, i) => [nome.trim(), (valores[i] ?? '').trim()])));
}

// "Intel(R) Core(TM) i5-7400 CPU @ 3.00GHz" vira "Intel Core i5-7400".
const processadorCurto = (s) => s
  .replace(/\((R|TM|C)\)/gi, '')
  .replace(/^\d+(st|nd|rd|th) Gen /i, '')
  .replace(/\s+@.*$/, '')
  .replace(/\s+with .*$/i, '')
  .replace(/\s+\S+-Core Processor.*$/i, '')
  .replace(/\s+(CPU|Processor)\b/gi, '')
  .replace(/\s+/g, ' ')
  .trim();

const semParenteses = (s) => s.replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();

const MARCAS = [[/lenovo/i, 'Lenovo'], [/dell/i, 'Dell'], [/hewlett|^hp\b/i, 'HP'], [/positivo/i, 'Positivo'], [/acer/i, 'Acer'], [/asus/i, 'ASUS'], [/itautec/i, 'Itautec'], [/daten/i, 'Daten']];
function modeloCurto(fabricante, modelo) {
  const marca = (MARCAS.find(([padrao]) => padrao.test(fabricante)) || [null, semParenteses(util(fabricante))])[1];
  const nome = semParenteses(util(modelo));
  if (!nome) return marca;
  return !marca || nome.toLowerCase().startsWith(marca.toLowerCase()) ? nome : `${marca} ${nome}`;
}

// "Microsoft Windows 10 Pro 22H2" vira "Windows 10"; "Ubuntu 24.04.1 LTS" vira "Ubuntu 24.04".
function windowsCurto(s) {
  const m = /Windows\s+(\d+(\.\d+)?|XP|Vista)/i.exec(s || '');
  return m ? `Windows ${m[1]}` : 'Windows';
}
function linuxCurto(s) {
  const nome = semParenteses(s || '').replace(/\bGNU\/Linux\b/i, '').replace(/\bLTS\b/i, '').replace(/(\d+\.\d+)\.\d+/, '$1').replace(/\s+/g, ' ').trim();
  return nome || 'Linux';
}

/**
 * Junta os registros do inventário em uma máquina por lugar.
 * anterior: as máquinas que o site já mostra, para manter quem estava "em manutenção".
 * Devolve { maquinas, avisos, erros, observacoes }; com erros, nada deve ser gravado.
 */
export function montar(registros, { lugares = 7, anterior = [] } = {}) {
  const avisos = [];
  const erros = [];

  // 1. Só os registros com lugar válido, do mais antigo para o mais novo.
  const validos = [];
  registros.forEach((r, i) => {
    const bancada = (r.bancada || '').toUpperCase();
    const lugar = bancada === 'P' ? null : Number(r.lugar);
    if (bancada !== 'P' && !(BANCADAS.includes(bancada) && Number.isInteger(lugar) && lugar >= 1)) {
      avisos.push(`Linha ${i + 2} do arquivo ignorada: bancada "${r.bancada}" e lugar "${r.lugar}" não formam um lugar da sala.`);
      return;
    }
    validos.push({ ...r, bancada, lugar, chave: bancada === 'P' ? 'P' : bancada + lugar, ordem: i, serie: util(r.serie || ''), mac: util(r.mac || '') });
  });
  validos.sort((a, b) => (a.data || '').localeCompare(b.data || '') || a.ordem - b.ordem);

  // 2. Qual máquina é qual: dois registros com a mesma série ou a mesma placa de rede são a mesma máquina
  //    (no Linux sem sudo a série vem em branco, e a placa de rede faz a ponte com o registro do Windows).
  const dono = new Map();
  const raiz = (x) => { while (dono.get(x) !== x) x = dono.get(x); return x; };
  for (const r of validos) {
    const marcas = [r.serie && `s:${r.serie}`, r.mac && `m:${r.mac}`].filter(Boolean);
    for (const m of marcas) if (!dono.has(m)) dono.set(m, m);
    if (marcas.length === 2) dono.set(raiz(marcas[0]), raiz(marcas[1]));
    r.marca = marcas[0] || null;
  }
  for (const r of validos) r.maquina = r.marca ? raiz(r.marca) : null;

  // 3. Uma máquina registrada em dois lugares fica no mais recente (o técnico corrigiu a resposta);
  //    um lugar com duas máquinas fica com a mais recente.
  const ultimoLugar = new Map();
  for (const r of validos) if (r.maquina) ultimoLugar.set(r.maquina, r.chave);
  const noLugarCerto = validos.filter((r) => {
    if (!r.maquina || ultimoLugar.get(r.maquina) === r.chave) return true;
    avisos.push(`Uma máquina foi registrada na ${onde(r)} e depois em outro lugar: vale o registro mais recente.`);
    return false;
  });
  const ultimaMaquina = new Map();
  for (const r of noLugarCerto) if (r.maquina) ultimaMaquina.set(r.chave, r.maquina);
  const porLugar = new Map();
  const semLugar = new Set();
  for (const r of noLugarCerto) {
    if (r.maquina && ultimaMaquina.get(r.chave) !== r.maquina) {
      if (!semLugar.has(r.maquina)) avisos.push(`Duas máquinas diferentes foram registradas na ${onde(r)}: ficou a mais recente, e a outra está sem lugar. Confira na sala.`);
      semLugar.add(r.maquina);
      continue;
    }
    if (!porLugar.has(r.chave)) porLugar.set(r.chave, []);
    porLugar.get(r.chave).push(r);
  }

  // 4. Uma ficha por lugar: o valor mais recente de cada campo.
  const antes = new Map(anterior.map((m) => [m.bancada === 'P' ? 'P' : m.bancada + m.lugar, m]));
  const observacoes = [];
  const lista = [...porLugar.values()].map((grupo) => {
    const junto = {};
    for (const r of grupo) for (const [campo, valor] of Object.entries(r)) if (valor !== '' && valor != null) junto[campo] = valor;
    const ultimo = (sistema) => grupo.filter((r) => r.coletado_em === sistema).at(-1);
    const win = ultimo('Windows');
    const lin = ultimo('Linux');
    const sistemas = [];
    if (win) sistemas.push(windowsCurto(win.sistema));
    else if (/^Windows/i.test(lin?.outro_sistema || '')) sistemas.push('Windows');
    if (lin) sistemas.push(linuxCurto(lin.sistema));
    else if (/^Linux \(/i.test(win?.outro_sistema || '')) sistemas.push('Linux');
    const nomes = [...new Set(grupo.map((r) => r.nome).filter(Boolean))];
    if (nomes.length > 1) avisos.push(`Na ${onde(junto)} o nome da máquina muda de um sistema para o outro (${nomes.join(' e ')}): ficou "${junto.nome}".`);
    for (const texto of new Set(grupo.map((r) => r.observacao).filter(Boolean))) observacoes.push(`${onde(junto)}: ${texto}`);
    if (junto.bancada !== 'P' && junto.lugar > lugares) avisos.push(`A ${onde(junto)} passa dos ${lugares} lugares por bancada que o mapa desenha: o computador só aparece depois de ajustar o desenho.`);
    const era = antes.get(junto.chave);
    return {
      numero: junto.numero || '',
      nome: junto.nome || '',
      bancada: junto.bancada,
      lugar: junto.lugar,
      situacao: era && era.situacao === 'manutencao' ? 'manutencao' : 'ok',
      aviso: era && era.situacao === 'manutencao' ? era.aviso || '' : '',
      modelo: modeloCurto(junto.fabricante || '', junto.modelo || ''),
      processador: processadorCurto(junto.processador || ''),
      memoria: junto.memoria_gb ? `${junto.memoria_gb} GB` : '',
      disco: semParenteses(junto.disco || ''),
      sistema: sistemas.join(' e '),
    };
  });
  const posicao = (m) => (m.bancada === 'P' ? 1e6 : BANCADAS.indexOf(m.bancada) * 1000 + m.lugar);
  lista.sort((a, b) => posicao(a) - posicao(b));

  // 5. Números: os da etiqueta; se ninguém tem etiqueta, a ordem do mapa.
  const daTurma = lista.filter((m) => m.bancada !== 'P');
  if (daTurma.length && daTurma.every((m) => m.numero === '')) {
    daTurma.forEach((m, i) => { m.numero = String(i + 1); });
    avisos.push('Nenhum computador tinha número: numerei na ordem do mapa (bancada A do lugar 1 em diante, depois B, C e D).');
  }
  for (const m of lista) {
    if (m.bancada === 'P' && m.numero === '') m.numero = 'P';
    if (m.numero === '') erros.push(`O computador da ${onde(m)} está sem número e outros têm: preencha a coluna "numero" dele no arquivo.`);
  }
  const vistos = new Map();
  for (const m of lista.filter((x) => x.numero !== '')) {
    if (vistos.has(m.numero)) erros.push(`O número ${m.numero} aparece duas vezes: ${onde(vistos.get(m.numero))} e ${onde(m)}.`);
    else vistos.set(m.numero, m);
  }

  // 6. Lugares que ficaram sem registro.
  const faltam = [];
  for (const bancada of BANCADAS) for (let lugar = 1; lugar <= lugares; lugar++) if (!porLugar.has(bancada + lugar)) faltam.push(bancada + lugar);
  if (!porLugar.has('P')) faltam.push('mesa do professor');
  if (faltam.length) avisos.push(`Sem registro (não aparecem no mapa): ${faltam.join(', ')}.`);

  const maquinas = lista.map((m) => {
    const limpa = Object.fromEntries(Object.entries(m).filter(([, v]) => v !== '' && v != null));
    if (/^\d+$/.test(limpa.numero)) limpa.numero = Number(limpa.numero);
    return limpa;
  });
  return { maquinas, avisos, erros, observacoes };
}

/** O texto de js/maquinas.js. */
export function escrever(maquinas) {
  const valor = (v) => (typeof v === 'number' ? String(v) : `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`);
  const ficha = (m) => `    { ${Object.entries(m).map(([campo, v]) => `${campo}: ${valor(v)}`).join(', ')} },`;
  return `// Computadores do laboratório, para o mapa da sala (js/mapa.js).
//
// Gerado por ferramentas/gerar-maquinas.mjs a partir do inventário feito na sala.
// Para marcar um computador como parado, troque aqui a situacao dele para 'manutencao' e escreva o
// motivo em "aviso"; a ferramenta mantém essa marca quando o arquivo é gerado de novo.
//
// Cada máquina tem:
//   numero    o que aparece no quadrinho do mapa (e na etiqueta da máquina)
//   nome      nome da máquina na rede
//   bancada   A, B, C ou D, da esquerda para a direita de quem olha dos quadros para as janelas;
//             P é a mesa do professor
//   lugar     1 em diante, contando a partir das janelas (a mesa do professor não tem lugar)
//   situacao  'ok' ou 'manutencao'; em manutenção, "aviso" diz o que houve
//   modelo, processador, memoria, disco, sistema   a configuração
window.LAB_MAQUINAS = {
  provisorio: false,
  maquinas: [
${maquinas.map(ficha).join('\n')}
  ],
};
`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [entrada, saida] = process.argv.slice(2);
  if (!entrada) {
    console.error('Uso: node ferramentas/gerar-maquinas.mjs caminho/do/inventario.csv [saida.js]');
    process.exit(1);
  }
  const site = fileURLToPath(new URL('..', import.meta.url));
  const destino = saida ? resolve(saida) : resolve(site, 'js/maquinas.js');
  const lugares = Number(/const LUGARES = (\d+);/.exec(readFileSync(resolve(site, 'js/mapa.js'), 'utf8'))[1]);

  // Quem já estava em manutenção no site continua, a menos que os dados atuais sejam os provisórios, de antes do inventário.
  let anterior = [];
  if (existsSync(destino)) {
    try {
      const mundo = { window: {} };
      vm.runInNewContext(readFileSync(destino, 'utf8'), mundo);
      if (mundo.window.LAB_MAQUINAS && !mundo.window.LAB_MAQUINAS.provisorio) anterior = mundo.window.LAB_MAQUINAS.maquinas;
    } catch { /* arquivo antigo ilegível: começa do zero */ }
  }

  const registros = lerCsv(readFileSync(entrada, 'utf8'));
  const { maquinas, avisos, erros, observacoes } = montar(registros, { lugares, anterior });
  console.log(`${registros.length} registros lidos, ${maquinas.length} computadores.`);
  if (resolve(entrada).startsWith(site.endsWith(sep) ? site : site + sep)) avisos.push('O inventário está dentro da pasta do site. Ele tem número de série e patrimônio: guarde-o fora daqui.');
  const mostrar = (titulo, itens) => { if (itens.length) console.log(`\n${titulo}\n${itens.map((t) => `  - ${t}`).join('\n')}`); };
  mostrar('Para conferir:', avisos);
  mostrar('Observações do técnico (não vão para o site):', observacoes);
  if (erros.length) {
    mostrar('Não gravei nada. Para corrigir:', erros);
    process.exit(1);
  }
  writeFileSync(destino, escrever(maquinas));
  console.log(`\nGravado: ${destino}`);
}
