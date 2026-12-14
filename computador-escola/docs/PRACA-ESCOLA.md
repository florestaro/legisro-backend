# Praça Escola — documentação completa e funções numeradas

> **Estado atual: reduzida ao ambiente e aos 3 jogos.** Todas as 39 funções numeradas abaixo estão **desligadas** e voltam **uma por uma**, na ordem em que combinarmos. O código de cada função continua no programa; só está travado. Este documento é o mapa: o que cada função faz, onde está o código e o que testar ao religá-la.

## 1. O que fica sempre ligado (não é função)

**Ambiente**
- O mapa da cidade: 2D (de cima) ou 3D isométrico (o instrutor escolhe para a turma), giro ↺ ↻, abertura em maquete, zoom ("Ver a cidade inteira").
- Andar: clicando no chão (treina o mouse) ou com as setas (treina o teclado); clicar num prédio leva o boneco até a porta.
- Quem está na praça: o boneco de cada aluno de verdade (avatar do cadastro) em outro computador da sala, e "👥 N aqui".
- Nomes sem poluição (só o que está perto ou sob o mouse; 🏷️ mostra tudo), a fonte e as dicas de tela.
- O instrutor: 🔒 fechar/abrir a praça e 🗺️/🧊 trocar 2D e 3D.
- No modo navegador (demonstração), colegas de demonstração andam pelo mapa.

**Jogos (prédios na Praça, cada um abre a sua janela)**
- 🍔 **Restaurante do Digão** (lanchonete) — jogo em Flash rodando no Ruffle; moedas pelo placar dos jogos.
- 🟢 **Agar da Turma** (arena) — rodadas de 5 minutos; pódio 15/10/5; até 45 moedas por dia.
- 🐍 **Cobrinha da Turma** (arena) — igual ao Agar.
- 🥇 **Placar dos jogos** — janela com os pódios e os prêmios (regras em `placar-regras.js`).

Tudo o que não está nesta seção é função numerada.

## 2. Como a trava funciona (para reintroduzir)

- **Lista:** `app/js/praca-funcoes.js` → `LIGADAS = []` (hoje vazia). Cada função é um objeto do `CATALOGO` com número, grupo, nome, pedidos ao servidor (`metodos`) e lugares do mapa (`lugares`).
- **Servidor** (`praca-regras.js`, função `protegida`): cada pedido de função desligada é recusado com *"Esta parte da Praça Escola está em obras (F12: …)"*. O estado que a praça devolve a cada meio segundo (`sincronizar`) sai sem a parte da função desligada e traz `funcoes` (a lista ligada) para a tela.
- **Tela** (`apps/praca.js`): os botões de função desligada ficam escondidos (`.pr-funcao-off`); clicar num prédio/mesa/mural de função desligada mostra o aviso *"em obras"* com o número da função; os 9 lugares da cidade que cresce ficam em obra; moradores somem (F33).
- **Banco das moedas** (`carteira.js`): a aba 🏦 só aparece com a F22 ligada.
- **Testes:** `npm run teste:praca-funcoes` confere o catálogo, que tudo desligado é recusado, e que ligar uma só liberta só ela. Os testes das funções (`teste:perigos`, `teste:praca`, `teste:fase*`...) ligam todas com `CE_PRACA_FUNCOES=todas`. Para testar uma só: `CE_PRACA_FUNCOES=F07 npm run teste:praca-funcoes`.

### Passo a passo para reintroduzir a função Fnn
1. Reler a linha da função na tabela abaixo (o que faz, onde está, dependências).
2. Revisar/atualizar o código dela (regras, tela, textos, desafio para 12+ alunos quando for o caso).
3. Pôr `'Fnn'` em `LIGADAS` (`app/js/praca-funcoes.js`).
4. Rodar `npm run teste:praca-funcoes` (ajustar o teste se a função ficou ligada de propósito) e o teste da função (`CE_PRACA_FUNCOES=Fnn`).
5. Conferir na Praça (Electron e demonstração), atualizar este documento (coluna *Estado*) e o README.

## 3. Catálogo das funções

### Convivência

| Nº | Função | O que faz | Estado | Depende de |
|---|---|---|---|---|
| **F01** | Conversa | Balões de fala em cima do boneco, frases prontas, texto livre, registro da conversa, palavrões viram asteriscos; o instrutor silencia alunos e escolhe "só frases prontas". | ⏸️ desligada | — |
| **F02** | Gestos e mão levantada | Acenar 👋, aplaudir 👏 e pedir ajuda 🙋 (a mão levantada aparece para todos, inclusive instrutor e monitores). | ⏸️ desligada | — |
| **F03** | Megafone do instrutor | O recado do instrutor aparece no mapa de todos e é falado em voz alta. | ⏸️ desligada | — |
| **F04** | Chamar todos para a fonte | O instrutor chama a turma: quem está na praça vai para perto da fonte e quem está fora recebe o convite. | ⏸️ desligada | — |
| **F05** | Hora da Praça | O instrutor informa a que horas as aulas terminam; 15 minutos antes a praça abre e o Professor Virtual chama todo mundo. | ⏸️ desligada | — |

### A cidade

| Nº | Função | O que faz | Estado | Depende de |
|---|---|---|---|---|
| **F06** | A cidade cresce com a turma | Os 9 lugares começam em obra e acendem quando metade da turma conclui o módulo ligado a eles; pílula "🏙️ Cidade", ⭐ do desafio, confete. | ⏸️ desligada | F30 não é necessária |
| **F07** | Rua da Turma e casas | Cada aluno tem a sua casa (terreno, casa pronta, enfeites por curso concluído); na "Sua casa" ficam as medalhas na parede. | ⏸️ desligada | — |
| **F08** | Escola (as Aulas) | O prédio da Escola abre as Aulas do curso. | ⏸️ desligada | — |
| **F09** | Tarefa do dia e desafio da semana | Cada lugar aceso tem uma tarefa rápida por dia (leitura, horta, telegrama, pescaria de palavras...); metade da turma numa tarefa dá ⭐ e 40 moedas ao cofre. | ⏸️ desligada | F06 (os prédios precisam estar acesos para a tarefa ser feita, exceto os que não são da cidade que cresce) |
| **F10** | Novela da cidade | No coreto o instrutor abre 1 capítulo por semana; as pistas 🔎 ficam nos lugares; a turma resolve junta e o instrutor revela o final. | ⏸️ desligada | F06 (pistas ficam nos lugares) |
| **F30** | Dia da cidade | Em 15 minutos a cidade vai das 8h às 18h (a luz muda: manhã, sol a pino, fim de tarde); relógio 🕗 na tela. | ⏸️ desligada | — |
| **F31** | Coleta seletiva | Lixo aparece no chão; o aluno leva à lixeira da cor certa (azul papel, vermelha plástico, verde vidro, amarela metal, marrom orgânico); 2 moedas por acerto. | ⏸️ desligada | — |
| **F32** | Agendar consulta no Posto | Treino de agendamento no Posto de Saúde sem cair no golpe; 5 moedas por dia. | ⏸️ desligada | F06 |
| **F33** | Moradores | Dona Rosa, Dona Lúcia, Seu Raimundo, Enfermeira Cida, Seu Bené e o Moço da Oferta: conversas que ensinam. | ⏸️ desligada | — |
| **F34** | Jogo da velha e dominó | Mesa do jogo da velha: dois colegas (ou um contra o computador). A mesa de dominó só mostra o aviso "em breve". | ⏸️ desligada | — |
| **F35** | Mural de recados | Os alunos pregam recados; o instrutor tira. | ⏸️ desligada | — |
| **F36** | Votação e Lote da turma | A turma vota no que construir no Lote (quadra, horta ou biblioteca); o instrutor encerra e abre outra votação. | ⏸️ desligada | — |
| **F37** | Correios (E-mail) | O prédio dos Correios abre o programa de E-mail. | ⏸️ desligada | — |
| **F38** | Prefeitura (Cidadão Digital) | A Prefeitura abre o Cidadão Digital. | ⏸️ desligada | — |
| **F39** | Estação (Digitação) | A Estação Madeira-Mamoré abre os textos da nossa terra na Digitação. | ⏸️ desligada | — |

### Eventos urgentes

| Nº | Função | O que faz | Estado | Depende de |
|---|---|---|---|---|
| **F11** | Incêndio na lata de lixo | O fogo se alastra pelo mapa; balde na fonte, poste de luz (água não), Bombeiros 193; vence quem zera o perigo em 3 minutos. | ⏸️ desligada | — |
| **F12** | Enchente do Rio Madeira | O rio sobe fileira por fileira; sacos de areia na barreira, Defesa Civil 199. | ⏸️ desligada | — |
| **F13** | Temporal | Chuva forte com alerta; árvores caem na rua e fios; avisar a Defesa Civil. | ⏸️ desligada | — |

### Eventos especiais

| Nº | Função | O que faz | Estado | Depende de |
|---|---|---|---|---|
| **F14** | Cofre, vaquinha e loja de eventos | O cofre da turma soma moedas por aula; a turma junta numa vaquinha para comprar eventos especiais (💰 da praça). | ⏸️ desligada | F09 (o cofre soma os desafios da semana) |
| **F15** | Festa com fogos (100 moedas) | O Professor Virtual conduz a festa no coreto; as palmas animam. | ⏸️ desligada | F14 (compra pela vaquinha; o instrutor começa de graça sem F14) |
| **F16** | Caça ao tesouro (150 moedas) | 8 baús pela cidade; quem chega primeiro ganha 5 moedas. | ⏸️ desligada | F14 |
| **F17** | Bingo do coreto (200 moedas) | O professor sorteia e fala os números; cartela de 9 números; cartela cheia ganha 30 moedas. | ⏸️ desligada | F14 |
| **F18** | Treino de brigada (80 moedas) | Um evento urgente surpresa para treinar (precisa de F11, F12 ou F13). | ⏸️ desligada | F11, F12 ou F13 |

### Trabalho e dinheiro

| Nº | Função | O que faz | Estado | Depende de |
|---|---|---|---|---|
| **F19** | Entrevista de emprego | No primeiro acesso o recrutador (Professor Virtual) faz as perguntas; 20 moedas; o professor lê e envia retorno. | ⏸️ desligada | — |
| **F20** | Agência de Empregos e vagas com prova | Vagas com prova rápida (datilógrafo, caixa, recepcionista, auxiliar); nota 60+ contrata (crachá e salário), 90+ supervisor; o professor cria vagas. | ⏸️ desligada | F19 (a entrevista vem antes das vagas) |
| **F21** | Promoções | Vagas que só abrem para quem já foi contratado (escrevente, fiscal de caixa); pagam mais. | ⏸️ desligada | F20 |
| **F22** | Banco das moedas | Conta (cai o salário), saque, depósito, poupança 0,5%/dia, aplicação 1%/dia (3 dias) e empréstimo (até 150, 2%/dia). | ⏸️ desligada | F27 para entrar pelo prédio (a aba 🏦 das Minhas moedas só precisa da F22) |
| **F23** | Contas do mês e boleto falso | Chega uma conta por dia (luz, água, aluguel); atraso tem multa de 10%; de 3 em 3 dias, boleto falso pelo WhatsApp. | ⏸️ desligada | F22 e F30 (a conta chega a cada dia da cidade) |
| **F24** | Meu nome (score de crédito) | Começa em 500; define limite e juros do empréstimo; nome sujo bloqueia. | ⏸️ desligada | F22 |
| **F25** | Golpes do banco | SMS do "empréstimo aprovado" ou falso gerente; quem não cai ganha 5 moedas. | ⏸️ desligada | F22 e F30 |
| **F26** | Caixa eletrônico | Treino de caixa eletrônico no Banco (sacar R$ 50 com segurança), 5 moedas por dia. | ⏸️ desligada | F27 e F22 |
| **F27** | Banco Escola (prédio) | O prédio do Banco abre o app de banco; é a porta para F22 e F26. | ⏸️ desligada | — |
| **F28** | Feira da turma (Pix) | Cada aluno abre a sua barraca; os colegas compram com Pix e recebem comprovante. | ⏸️ desligada | F06 (o barracão acende com a turma, mas a feira funciona mesmo em obra) |
| **F29** | Dinheiro da turma (professor) | Painel do professor: conta, guardado, dívida e nome de cada aluno. | ⏸️ desligada | F22 |

## 4. Onde está o código de cada função

| Nº | Arquivos, funções e pedidos |
|---|---|
| F01 | praca-regras.js (falar, silenciar, FRASES) · apps/praca.js (chat, balões) · canais praca:falar, praca:silenciar |
| F02 | praca-regras.js (gesto) · apps/praca.js (botões 👋 👏 🙋) · canal praca:gesto |
| F03 | praca-regras.js (megafone) · apps/praca.js (📣) · canal praca:megafone |
| F04 | praca-regras.js (chamar, convite) · canal praca:chamar · convite vem na presença (sala:presenca) |
| F05 | praca-regras.js (horario, verificarHora) · apps/praca.js (⏰) · canais praca:horario, praca:configurar-horario, praca:testar-hora |
| F06 | praca-regras.js (avaliar, cidade, informarModulos) · praca-mapa.js (CIDADE) · apps/praca.js (obra, mostrarPredio, abrirCidade) · canais praca:modulos, praca:cidade |
| F07 | praca-regras.js (casaDe) · apps/praca.js (abrirCasa, RUA) · mapa: casa-ana, sua-casa, casa-bruno |
| F08 | apps/praca.js (LUGAR.escola → Aulas) · mapa: escola |
| F09 | praca-novela.js (TAREFAS) · praca-regras.js (tarefa, fazerTarefa) · apps/praca.js (abrirTarefa) · canais praca:tarefa, praca:fazer-tarefa |
| F10 | praca-novela.js (CAPITULOS) · praca-regras.js (novela, abrirCapitulo, resolverPista, revelarFinal) · apps/praca.js (abrirNovela) · canais praca:novela, praca:abrir-capitulo, praca:resolver-pista, praca:revelar-final |
| F30 | praca-regras.js (relogioDoDia) · apps/praca.js (aplicarDia, andarDia, luz) |
| F31 | praca-novela.js (COLETA) · praca-regras.js (coletar, atualizarColeta) · apps/praca.js (pegarLixo, jogarLixo) · canal praca:coleta |
| F32 | apps/praca.js (abrirAgendamento) · mapa: posto |
| F33 | praca-mapa.js (MORADORES) · apps/praca.js (abrirNo, conversas) |
| F34 | praca-regras.js (mesa, jogadaDoComputador) · apps/praca.js (abrirMesa) · canal praca:mesa |
| F35 | praca-regras.js (mural, recado, apagarRecado) · apps/praca.js (abrirMural) · canais praca:mural, praca:recado, praca:apagar-recado |
| F36 | praca-regras.js (votacao, votar, encerrarVotacao, novaVotacao) · apps/praca.js (conteudoLote, cofre) · canais praca:votacao, praca:votar, praca:encerrar-votacao, praca:nova-votacao |
| F37 | apps/praca.js (LUGAR.correios → E-mail) · mapa: correios |
| F38 | apps/praca.js (LUGAR.prefeitura → Cidadão Digital) · mapa: prefeitura |
| F39 | apps/praca.js (LUGAR.estacao → Digitação) · mapa: estacao |
| F11 | praca-novela.js (EMERGENCIAS.incendio) · praca-regras.js (atualizarEmergencia, iniciarEmergencia) · apps/praca.js (desenharFogo) · canais praca:emergencia-* |
| F12 | praca-novela.js (EMERGENCIAS.rio) · apps/praca.js (desenharEnchente) |
| F13 | praca-novela.js (EMERGENCIAS.chuva) · apps/praca.js (desenharTemporal, árvores caídas) |
| F14 | praca-novela.js (ESPECIAIS) · praca-regras.js (loja, doar, encerrarEspecial, bonus) · apps/praca.js (abrirLoja) · canais praca:loja, praca:doar, praca:especial-encerrar |
| F15 | praca-novela.js (ESPECIAIS.festa) · apps/praca.js (aplicarEspecial) |
| F16 | praca-novela.js (ESPECIAIS.tesouro) · praca-regras.js (checarBaus) · apps/praca.js (desenharBaus) |
| F17 | praca-novela.js (ESPECIAIS.bingo) · praca-regras.js (bingo) · apps/praca.js (desenharBingo, gritarBingo) · canal praca:bingo |
| F18 | praca-novela.js (ESPECIAIS.brigada) · começa uma emergência (F11/F12/F13) |
| F19 | praca-novela.js (ENTREVISTA) · praca-regras.js (entrevista, entrevistas, comentarEntrevista, minhaEntrevista) · apps/praca.js (abrirEntrevista) · canais praca:entrevista*, praca:minha-entrevista, praca:comentar-entrevista |
| F20 | praca-novela.js (VAGAS, PROVAS) · praca-regras.js (vagas, criarVaga, removerVaga) · apps/praca.js (abrirVagas, abrirProva, provaDitado/Contas/Memoria/Ficha) · canais praca:vagas, praca:criar-vaga, praca:remover-vaga |
| F21 | praca-novela.js (VAGAS com "requer") · praca-regras.js (filtro na lista de vagas) |
| F22 | carteira.js (banco: conta, poupança, aplicação, empréstimo) · aba 🏦 das Minhas moedas |
| F23 | carteira.js (contas, boleto falso) · apps/praca.js (aplicarDia) |
| F24 | carteira.js (score, faixa, nome sujo) |
| F25 | apps/praca.js (mostrarGolpe, golpe SMS/falso gerente) · carteira.js (golpe) |
| F26 | apps/praca.js (abrirCaixa) |
| F27 | apps/praca.js (LUGAR.banco, opções do prédio) · mapa: banco |
| F28 | praca-regras.js (feira, abrirBarraca, comprar, ...) · apps/praca.js (abrirFeira, pagarPix) · canais praca:feira* |
| F29 | praca-regras.js (financas) · apps/praca.js (abrirFinancas) · canal praca:financas |

Arquivos da Praça (`app/js/`): `apps/praca.js` (a janela e toda a tela), `praca-regras.js` (servidor e modo navegador), `praca-mapa.js` (o mapa: lugares, objetos, moradores), `praca-novela.js` (tarefas, novela, emergências, eventos especiais, vagas e provas), `praca-iso.js` (3D isométrico), `praca-abertura3d.js` (a maquete de abertura), `praca-funcoes.js` (esta trava). Os pedidos ficam em `src/canais.js` (`praca:*`).

## 5. Os prédios e como estão agora

| Prédio / objeto | Função | Agora |
|---|---|---|
| Escola | F08 | em obras |
| Casas (3) e "Sua casa" | F07 | em obras |
| Agência de Empregos | F20 | em obras |
| Lote da turma | F36 | em obras |
| Banco Escola | F27 | em obras |
| Correios | F37 | em obras |
| Prefeitura | F38 | em obras |
| Posto de Saúde | F32 | em obras |
| Feira | F28 | em obras |
| Horta comunitária | F09 | em obras |
| Estação Madeira-Mamoré | F39 | em obras |
| Cais do Rio Madeira | F09 | em obras |
| Coreto | F10 | em obras |
| Jogo da velha / Dominó | F34 | em obras |
| Mural de recados | F35 | em obras |
| Lixeiras coloridas | F31 | em obras |
| Fonte | ambiente | **ligada** |
| 🍔 Restaurante do Digão | jogo | **ligada** |
| 🟢 Agar | jogo | **ligada** |
| 🐍 Cobrinha | jogo | **ligada** |

## 6. Números e regras de referência (do que existe hoje, para revisar na reintrodução)

- **Moedas por feito na praça:** tarefa do dia 5; pista da novela 10; final da novela 20; evento urgente vencido 15 (tentativa 5); caça ao tesouro 5 por baú; bingo 30; coleta seletiva 2 por acerto (10 acertos: medalha ♻️); caixa eletrônico 5/dia; agendar consulta 5/dia; entrevista 20; boleto/golpe evitado 5.
- **Cofre da turma:** 4 moedas por aula concluída pelos alunos; 40 por desafio da semana.
- **Eventos urgentes:** 3 minutos; 3 tipos (incêndio, enchente, temporal); medalha 🚒 Brigada da praça.
- **Eventos especiais:** festa 100 · tesouro 150 · bingo 200 · brigada 80 (comprados na vaquinha; começam 20 s depois; instrutor começa de graça).
- **Vagas:** nota 60+ contrata (crachá e salário uma vez por dia por vaga), 90+ supervisor (+10); vaga em destaque paga 50% a mais; promoções só para quem já foi contratado.
- **Banco:** poupança 0,5%/dia; aplicação 1%/dia (3 dias); empréstimo até 150 a 2%/dia (score bom: 250 a 1,5%; baixo: 60 a 3%); conta atrasada 2 dias = nome sujo; multa 10%.
- **Medalhas ligadas à praça:** Passeio na praça, Professor por um dia, Caixa da feira, Olho vivo, Bom de jogo (velha), Detetive da novela, Brigada da praça, Contratado(a), Promovido(a), Cidade limpa, Mão na massa.
- **Dados no disco do instrutor:** `praca.json` (mural, votação, escolhas do instrutor, módulos concluídos, prédios acesos, tarefas feitas, novela, entrevistas, vagas, feira, loja); posição e conversa só na memória.

## 6b. Banco dos Jogos (prédio novo, sempre ligado)

Não é uma função F: fica ao lado do coreto (`bancojogos`, 🏆). No fim de cada rodada do Agar/Cobrinha e de cada ano do
Restaurante do Digão, o desempenho dá XP (nível por jogo: Novato, Aprendiz, Craque, Mestre, Lenda) e **reais** guardados no banco
(R$ 0,50 a R$ 20 por sessão, bônus e prêmio por nível, R$ 200 por Mestre nos três jogos; até R$ 30 por jogo por dia); o aluno retira com comprovante. Regras e números no README ("Banco dos Jogos").

## 6c. RH (antiga Agência de Empregos, sempre ligado)

O prédio `empregos` é agora o **RH**: seleção da turma com sala de espera, 5 provas sincronizadas (ditado narrado pelo Professor
Escola, digitação, conferência, contas, atendimento) e todos contratados e pagos por produtividade (R$ 0,50 por ponto da média, R$ 20 de destaque ao melhor) no Banco dos Jogos. Detalhes no README
("RH: a seleção da turma"). A F20 deixou de ser dona do prédio: ela segue desligada e guarda só as vagas antigas (entrevista e
prova por vaga), que reaparecem no diálogo do RH quando a F20 for religada.

## 6d. Escape Room (sempre ligado)

O prédio `escape` (🔐, ao lado da Estação Madeira-Mamoré, que encolheu de 9 para 7 quadrinhos de largura) abre o jogo
**Fuga da Sala de Informática** (`app/js/apps/escape.js`; regras em `app/js/escape-regras.js`). Cada aluno joga sozinho:
explora uma **sala** (computador, arquivo, celular, cofre e porta, cada um com um cadeado) e tem **10 minutos** para abrir os **5 cadeados**, em qualquer ordem, com o que aprendeu no curso (atalhos de teclado, contar arquivos por tipo,
achar a mensagem de golpe, somar uma lista de compras como na planilha e decifrar uma palavra pela cifra de César).
Os cadeados são sorteados a cada fuga (dá para jogar de novo). Resposta errada tira **15 s**; cada dica tira **30 s**.
O gabarito fica só no servidor da sala.

**Pagamento em reais no Banco dos Jogos** (pelo tempo que sobra no relógio ao escapar): mais de 60% = **R$ 10**
(Mestre da fuga), 40% = R$ 6, 20% = R$ 4, qualquer sobra = R$ 2. Quem não escapa mas abriu 2 cadeados ou mais ganha
**R$ 0,50** (participou). Cada fuga é paga uma só vez e o limite é **R$ 20 por dia** no Escape Room. Não tem nível/XP
(fica fora da regra "Mestre nos três jogos"). Testes: `npm run teste:escape-regras`.

## 7. Desafios conhecidos (a resolver na reintrodução)

- Os eventos e tarefas atuais foram considerados **fáceis demais para 12 ou mais alunos**: ver `docs/plano-praca-trabalho-e-eventos.json` (contratação em 7 etapas, 7 empresas com ordens de serviço, 5 eventos desafiadores: ataque hacker, cheia do Madeira, queimada, apagão, investigação).
- O teste "PC 2 vê a Ana andar" (`teste:praca`) é instável e passa na reexecução.
- A mesa de dominó é só um aviso "em breve".

## 8. Histórico

- A Praça tinha todas as funções ligadas até esta versão. Esta versão numera as 39 funções, desliga todas e documenta; a reintrodução é uma a uma, a pedido do instrutor-desenvolvedor.
