# LabCD&E

Site e sistema de reservas do Laboratório de Ciência de Dados e Estatística (IME/UFU).

- O site é estático e fica no GitHub Pages: https://labcdeufu.github.io/
- As reservas ficam em uma planilha Google, atendida por um Google Apps Script (`backend/Code.gs`).
- Só entra quem estiver na aba `Professores`. O acesso é por código enviado por e-mail, sem senha.

## Ativar as reservas

1. Crie uma [planilha Google](https://sheets.new) e abra **Extensões > Apps Script**. O script só tem acesso a essa planilha.
2. Apague o conteúdo e cole o arquivo `backend/Code.gs`. Salve.
3. Escolha a função `configurar`, clique em **Executar** e autorize. As abas aparecem na planilha.
4. Clique em **Implantar > Nova implantação > App da Web**. Em "Executar como", escolha **Eu**. Em "Quem pode acessar", escolha **Qualquer pessoa**.
5. Copie o endereço que termina em `/exec` para `js/config.js`.
6. Na aba `Professores` da planilha, cadastre os professores do IME.

"Qualquer pessoa" permite que o site consulte a agenda. Reservar e cancelar continuam exigindo o código.

Ao mudar o `Code.gs`, cole a nova versão e use **Implantar > Gerenciar implantações > Editar > Nova versão**. Assim o endereço não muda.

## Planilha

| Aba | Para que serve |
| --- | --- |
| `Professores` | Quem pode reservar: `email`, `nome`, `papel` (`professor` ou `coordenador`), `ativo` (`sim` ou `não`) |
| `Grade` | Opcional. Horários ocupados toda semana sem reserva pelo site |
| `Semestres` | Início e fim de cada período letivo |
| `Bloqueios` | Feriados e manutenção. `periodos` vazio fecha o dia todo |
| `Reposicoes` | Datas que seguem as aulas de outro dia da semana |
| `Reservas` | Gravada pelo sistema |

Os períodos são `M1` a `M6`, `T1` a `T6` e `N1` a `N5`, na ordem dos horários de aula. Datas podem ser `AAAA-MM-DD` ou `DD/MM/AAAA`.

O calendário inicial segue a Resolução CONGRAD nº 158/2025 (campus Uberlândia).

## Contato

O e-mail do laboratório é `lab.cde@ime.ufu.br`. Ele aparece no site e é o endereço de resposta dos e-mails do sistema (`EMAIL_LAB` no `Code.gs`).

## Limites

- Uma conta Google comum envia até 100 e-mails por dia; uma conta Workspace, 1.500. Os últimos 40 do dia ficam reservados para os códigos de acesso: as confirmações param antes, e as reservas continuam valendo.
- A antecedência de três dias úteis gera um aviso, sem impedir a reserva. Para exigir, mude `EXIGIR_ANTECEDENCIA` no `Code.gs`.

## Desenvolvimento

```
node --test testes/*.test.js
node ferramentas/gerar-demo.mjs demo.html
```

O segundo comando gera uma demonstração em um único arquivo, sem gravar nem enviar nada.

## Identidade visual

O símbolo é uma simulação de Monte Carlo: pontos sorteados em um quadrado, e a proporção dos que caem dentro do quarto de círculo estima π (11 de 14 pontos, 4 × 11/14 = 22/7 ≈ 3,14). A abertura do site roda a mesma simulação ao vivo (`js/simulacao.js`).

| Cor | Código | Uso |
| --- | --- | --- |
| Azul ultramar | `#2B3FE0` | Cor principal, ações e horários livres |
| Noite | `#0E1330` | Texto e fundos escuros |
| Ipê | `#FFC629` | Destaque (os pontos de fora) |
| Papel | `#F6F5F1` | Fundo do site |

As fontes são Lexend (títulos), Inter (texto) e JetBrains Mono (horários e números), carregadas do Google Fonts.

Os arquivos da marca ficam em `img/` e são gerados por código:

```
node ferramentas/gerar-marca.mjs
```

O "&" do logotipo vem da fonte Montserrat (licença SIL Open Font). As outras letras são desenhadas pelo próprio gerador.
