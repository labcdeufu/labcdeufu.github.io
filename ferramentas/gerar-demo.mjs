// Gera uma demonstração em um único HTML, com o Code.gs real rodando no navegador.
// Uso: node ferramentas/gerar-demo.mjs saida.html
import { readFileSync, writeFileSync } from 'node:fs';
const ler = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const seguro = (s) => s.replace(/<\/script/gi, '<\\/script');
const demo = `
const falso = criarGoogleFalso({});
const api = carregarBackend(${JSON.stringify(ler('backend/Code.gs'))}, falso);
const aba = falso.planilha.getSheetByName('Professores');
aba.getRange(3, 1, 1, 4).setValues([['professor@exemplo.br', 'Professor de teste', 'professor', 'sim']]);
window.LAB_DEMO = async (p) => {
  const r = api(p);
  if (p.acao === 'pedirCodigo' && r.ok) {
    document.getElementById('demo-codigo').textContent = ' Código de acesso: ' + falso.emails.at(-1).subject.slice(-6) + '.';
  }
  return r;
};`;
const html = ler('index.html')
  .replace(/<link rel="stylesheet" href="css\/estilo.css[^>]*>/, () => `<style>${ler('css/estilo.css')}</style>`)
  .replace('<body>', () => '<body>\n<p style="margin:0;padding:.6rem 1rem;background:#ffc629;color:#0e1330" role="status">Demonstração: nada é gravado nem enviado. Entre com professor@exemplo.br ou, como coordenação, com lab.cde@ime.ufu.br.<strong id="demo-codigo"></strong></p>')
  .replace(/<script src="js\/config.js[^>]*><\/script>/, () => `<script>${seguro(ler('testes/google-falso.js'))}</script><script>${seguro(demo)}</script>`)
  .replace(/<script src="js\/app.js[^>]*><\/script>/, () => `<script>${seguro(ler('js/app.js'))}</script>`)
  .replace(/<script src="js\/simulacao.js[^>]*><\/script>/, () => `<script>${seguro(ler('js/simulacao.js'))}</script>`)
  .replace(/<script src="js\/letreiro.js[^>]*><\/script>/, () => `<script defer src="data:text/javascript;base64,${Buffer.from(ler('js/letreiro.js')).toString('base64')}"></script>`);
writeFileSync(process.argv[2], html);
