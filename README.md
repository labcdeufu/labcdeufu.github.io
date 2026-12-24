# LabCD&E

Site e sistema de reservas do Laboratório de Ciência de Dados & Estatística (IME/UFU).

- O site é estático e fica no GitHub Pages: https://labcdeufu.github.io/
- As reservas ficam em uma planilha Google, atendida por um Google Apps Script (`backend/Code.gs`).
- Só entra quem estiver na aba `Professores`. O acesso é por código enviado por e-mail, sem senha.
- Estudantes e docentes escrevem ao laboratório pela seção "Fale com o laboratório". As mensagens ficam em uma segunda planilha, separada da de reservas.

## Ativar as reservas

1. Com a conta Google do laboratório, crie uma [planilha Google](https://sheets.new) e abra **Extensões > Apps Script**. Essa é a planilha de reservas. A de mensagens o sistema cria sozinho, mais tarde.
2. Apague o conteúdo e cole o arquivo `backend/Code.gs`. Salve.
3. Escolha a função `configurar`, clique em **Executar** e autorize. O Google pede acesso às planilhas da conta, porque o sistema cria e abre a planilha de mensagens; ele só mexe nessa e na de reservas. As abas aparecem na planilha, com o e-mail do laboratório cadastrado como coordenação.
4. Clique em **Implantar > Nova implantação > App da Web**. Em "Executar como", escolha **Eu**. Em "Quem pode acessar", escolha **Qualquer pessoa**.
5. Copie o endereço que termina em `/exec` para `js/config.js`.
6. Na aba `Professores` da planilha, cadastre os professores do IME.

"Qualquer pessoa" permite que o site consulte a agenda. Reservar e cancelar continuam exigindo o código.

Ao mudar o `Code.gs`, cole a nova versão e use **Implantar > Gerenciar implantações > Editar > Nova versão**. Assim o endereço não muda.

## Planilha

| Aba | Para que serve |
| --- | --- |
| `Professores` | Quem pode reservar: `email`, `nome`, `papel` (`professor` ou `coordenador`), `ativo` (`sim` ou `não`). O papel `coordenador` cancela reservas de outras pessoas e reserva sem antecedência mínima: deixe-o só na linha do e-mail do laboratório, nunca na de um docente. A mudança de papel vale na hora |
| `Grade` | Opcional. Horários ocupados toda semana sem reserva pelo site |
| `Semestres` | Início e fim de cada período letivo |
| `Bloqueios` | Feriados e manutenção. `periodos` vazio fecha o dia todo |
| `Reposicoes` | Datas que seguem as aulas de outro dia da semana |
| `Reservas` | Gravada pelo sistema |

Os períodos são `M1` a `M6`, `T1` a `T6` e `N1` a `N5`, na ordem dos horários de aula. Datas podem ser `AAAA-MM-DD` ou `DD/MM/AAAA`.

O calendário inicial segue a Resolução CONGRAD nº 158/2025 (campus Uberlândia).

## Mensagens ao laboratório

Na seção "Fale com o laboratório", qualquer pessoa envia um problema, uma reclamação ou uma sugestão, sem entrar no site. Nome e e-mail são opcionais. Sem eles a mensagem é anônima, inclusive para quem está conectado: o site não envia a sessão junto.

- As mensagens ficam em uma planilha separada, chamada `Mensagens do LabCD&E`. O sistema cria esse arquivo quando chega a primeira mensagem, no Drive da conta Google que publicou a implantação. Só essa conta abre o arquivo. Para mais alguém ler, compartilhe pelo Drive.
- Cada mensagem gera um aviso para `lab.cde@ime.ufu.br`, com o texto e o endereço da planilha.
- As colunas são `recebida_em`, `assunto`, `de`, `mensagem`, `nome`, `email` e `situacao`. A `situacao` começa como `nova` e serve à coordenação: troque por `resolvida`, por exemplo. O sistema não lê essa coluna.
- Nome e e-mail são digitados por quem escreve e não são conferidos.
- No menu da planilha de reservas, **LabCD&E > Abrir a planilha de mensagens** mostra o endereço do arquivo.
- Não apague o arquivo. Na lixeira ele continua recebendo mensagens: restaure-o. Se foi apagado de vez, o mesmo item do menu libera a criação de outro, vazio.
- O site só mostra o formulário quando o sistema publicado aceita mensagens. Antes disso, mostra o e-mail do laboratório.

### Ativar em um sistema que já está no ar

1. Entre no Google com a conta que publicou o sistema, a do laboratório.
2. Cole o `backend/Code.gs` no Apps Script e salve. **Ainda não crie a nova versão da implantação.**
3. Recarregue a planilha de reservas e escolha **LabCD&E > Abrir a planilha de mensagens**. O Google pede uma autorização nova, para ver, editar, criar e excluir as planilhas da conta. Autorize.
4. Escolha o item de novo. Ele avisa que ainda não chegou nenhuma mensagem.
5. Agora sim: **Implantar > Gerenciar implantações > Editar > Nova versão**.

A ordem importa. A versão nova precisa da autorização do passo 3; publicada antes disso, o site para de responder até a autorização ser dada.

## Contato

O e-mail do laboratório é `lab.cde@ime.ufu.br` (`EMAIL_LAB` no `Code.gs`). Ele aparece no site e é o remetente dos e-mails do sistema quando a conta está conectada, como descrito abaixo. Sem a conexão, é o endereço de resposta.

Toda confirmação de reserva e todo cancelamento vão com cópia para esse endereço, e só para ele. O papel `coordenador` na planilha não põe o e-mail da pessoa em cópia, e a instalação nunca cadastra a conta Google de quem instala.

## E-mails pelo endereço do laboratório

O e-mail da UFU é do Microsoft 365, e o Google não pode enviar em nome dele. Por isso o `Code.gs` envia os códigos de acesso e os avisos de reserva pelo Microsoft Graph, com a conta do laboratório conectada uma única vez. Sem a conexão, ou se ela cair, os e-mails saem pela conta Google que publicou o script, e a coordenação recebe um aviso por dia até refazer a conexão.

Os e-mails que saem pela conta Google terminam com um aviso de que a mensagem é automática e de que o contato é `lab.cde@ime.ufu.br` (`RODAPE_GOOGLE` no `Code.gs`). O botão de responder já leva para esse endereço.

### 1. Registrar o aplicativo na Microsoft

Entre com `lab.cde@ime.ufu.br` no [Centro de administração do Microsoft Entra](https://entra.microsoft.com). Os nomes abaixo podem variar um pouco conforme a versão do portal.

1. Abra **Registros de aplicativo > Novo registro**.
2. Nome: `Reservas do LabCD&E`. Em "Tipos de conta com suporte", escolha **Somente um locatário**. Deixe o URI de redirecionamento em branco e clique em **Registrar**.
3. Na "Visão geral", copie o **ID do aplicativo (cliente)**.
4. Em **Autenticação**, ative **Permitir fluxos de cliente público** e salve.
5. Em **Permissões de API > Adicionar uma permissão > Microsoft Graph > Permissões delegadas**, marque `Mail.Send` e clique em **Adicionar permissões**.

Não crie segredo de cliente: o sistema não usa. Se o portal não deixar registrar o aplicativo, ou se a Microsoft pedir aprovação de administrador no passo de entrar com a conta, só o setor de TI da UFU pode liberar.

### 2. Conectar a conta do laboratório

1. Cole o `backend/Code.gs` no Apps Script e salve. **Ainda não crie a nova versão da implantação.**
2. Recarregue a planilha. Aparece o menu **LabCD&E**.
3. Escolha **LabCD&E > Conectar o e-mail do laboratório**. Na primeira vez o Google pede uma autorização nova (conectar-se a um serviço externo e mostrar janelas na planilha). Autorize e escolha o item de novo.
4. Cole o ID do aplicativo. A janela mostra um endereço e um código.
5. Em uma janela anônima do navegador, abra o endereço, digite o código, entre com `lab.cde@ime.ufu.br` e aceite o pedido de permissão.
6. Volte à planilha e clique em **OK**. O sistema envia um teste para a caixa do laboratório e só fica conectado se esse envio der certo.
7. Agora sim: **Implantar > Gerenciar implantações > Editar > Nova versão**.

A ordem importa. A versão nova precisa da autorização do passo 3; publicada antes disso, o site para de responder até a autorização ser dada.

### O que fica guardado

- Um token que só permite enviar e-mail como a conta conectada (`Mail.Send`). O script não lê a caixa de entrada e nunca vê a senha. O token fica nas propriedades do script, ao alcance de quem pode editar a planilha.
- O token se renova a cada envio. Ele vence após 90 dias sem uso ou quando a senha da conta muda: nesse caso, repita os passos 3 a 6.
- Os avisos de reserva ficam nos "Itens Enviados" do laboratório. Os códigos de acesso não ficam.
- **LabCD&E > Enviar um e-mail de teste** confere a conexão. **Desconectar** volta ao envio pelo Google.

## Limites

- Sem a conexão com o Microsoft 365, vale a cota do Google: uma conta comum envia até 100 e-mails por dia; uma conta Workspace, 1.500. Os últimos 40 do dia ficam reservados para os códigos de acesso: as confirmações param antes, e as reservas continuam valendo.
- A antecedência de três dias úteis gera um aviso, sem impedir a reserva. Para exigir, mude `EXIGIR_ANTECEDENCIA` no `Code.gs`.
- O site aceita até 5 mensagens ao laboratório a cada 10 minutos e 30 por dia, somando todo mundo (`MENSAGENS` no `Code.gs`). Acima disso, pede para a pessoa escrever para o e-mail do laboratório. Cada mensagem tem de 10 a 2.000 caracteres.
- Com a cota de e-mails do dia perto do fim, o aviso de mensagem nova não sai. A mensagem fica guardada na planilha do mesmo jeito.

## Mapa da sala

A seção "Onde fica cada computador" desenha a planta do laboratório a partir de dois arquivos:

- `js/maquinas.js`: o número, a bancada e o lugar de cada computador. Enquanto `provisorio` for `true`, a página avisa que a contagem e a numeração ainda não foram conferidas na sala, e a ficha não mostra situação nem configuração.
- `js/homenageados.js`: quem dá nome a cada computador, pelo número, com o link da Wikipédia, outra página boa sobre a pessoa (`pagina`: um perfil, um obituário, o lugar onde trabalhou) e o retrato. Toda foto leva autor, licença e a página de onde veio. Prefira foto de uso livre (domínio público ou Creative Commons, quase sempre do Wikimedia Commons); quando não existe, entra uma foto sem licença livre, marcada como `reprodução com crédito`, por decisão do coordenador. Sem foto, o mapa mostra as iniciais.
- `fotos/`: os retratos, já recortados em um quadrado com o rosto no centro (até 400 px de lado, em JPEG). Cada foto mantém a licença do original, indicada em `js/homenageados.js` e nos créditos da página.

Depois do inventário das máquinas, `js/maquinas.js` passa a ser gerado a partir dele, já com a configuração de cada uma:

```
node ferramentas/gerar-maquinas.mjs caminho/do/inventario.csv
```

O inventário tem número de série, patrimônio e endereço de rede: fica fora do repositório, e nada disso vai para o site. Para marcar um computador como parado, troque a `situacao` dele para `'manutencao'` no arquivo gerado e escreva o motivo em `aviso`.

Se a pasta `coletas` (a coleta completa de cada computador: programas instalados, pacotes do R e do Python, detalhes da máquina) estiver ao lado do `inventario.csv`, o mesmo comando acrescenta em `js/maquinas.js` a chave `programas`: o resumo de cada sistema, com o nome do programa, a versão e em quantas máquinas ele está. Só entram os programas de uma lista fixa de nomes; caminhos, contas, série e endereços de rede ficam na pasta da coleta, que também não entra no repositório. A página ainda não mostra esse resumo.

Cada computador tem um endereço próprio: `https://labcdeufu.github.io/#pc-21` abre a página já com a ficha do computador 21, e `#pc-P`, a do computador do professor. É o endereço do QR code das etiquetas coladas nas máquinas; se ele mudar, as etiquetas impressas deixam de funcionar.

## Letreiro "Agora no laboratório"

A faixa escura logo abaixo do topo (`js/letreiro.js`) passa as manchetes do momento, como nos canais de notícias: se a sala está livre ou ocupada agora, o que vem a seguir, os horários livres do dia, onde o laboratório fica e um computador por dia, em rodízio.

- As manchetes saem da mesma agenda que a página já recebeu e só mostram o que a agenda mostra a qualquer visitante (disciplina, docente e horário). A hora é a de Brasília, conferida a cada 15 segundos.
- Com uma agenda de outro dia (guardada no aparelho e sem conexão para atualizar), o letreiro mostra só as manchetes fixas, para não afirmar o que não sabe.
- O letreiro para com o mouse em cima, com o foco do teclado e no botão de pausa, que vale para as próximas visitas. Quem pediu menos movimento ao sistema vê as manchetes paradas.
- O endereço do laboratório (Bloco 1J, sala 110) aparece em três lugares, que um teste mantém iguais: a seção "O laboratório", a manchete fixa em `index.html` e a de `js/letreiro.js`.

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
