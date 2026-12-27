# Testes da sala de aula

Cinco testes automáticos do modo sala de aula em rede e um dos emojis (o último). Antes da primeira vez, rode
`npm install` na pasta `computador-escola`.

## Teste do servidor (rápido, sem tela)

```
npm run teste:servidor
```

Liga o servidor da sala sozinho (sem abrir o programa) e confere, pedido por pedido, cerca de 110 situações:
- o instrutor fecha e abre o programa, e os alunos continuam dentro;
- um aluno entra em outro computador, é removido pelo instrutor ou tem a senha trocada;
- 20 alunos entram ao mesmo tempo, e senhas erradas em série esbarram no limite;
- mensagens são entregues enquanto a caixa é gravada, uma caixa fica cheia ou alguém apaga de vez;
- dois instrutores criam aulas ao mesmo tempo;
- dados da escola, número dos certificados (reimprimir mantém o número), liberar aulas fora da sequência (o aluno não
  consegue mudar o que o instrutor liberou), a trilha do curso e a revisão rápida (só o instrutor troca),
  zerar "onde a turma trava" e o "🙋 Não entendi" na Sala ao vivo;
- a corrida de digitação: o convite chega com a presença, só o instrutor abre e dá a largada, o placar segue as regras
  (quem terminou primeiro, depois quem foi mais longe), e corrida de uma turma não convida as outras;
- a fase 2: a empresa do Gestão Fácil de cada aluno (o colega não lê); a **gincana** (só o instrutor abre e passa as
  rodadas, o convite chega com a presença, as equipes ficam do mesmo tamanho, a resposta certa fica escondida até o
  resultado, a resposta não muda depois de dada, na tarefa quem termina primeiro ganha mais e o resultado fica
  guardado); a **missão da semana** (só o instrutor troca); o **jornal** (matéria curta é recusada, no máximo 5 esperando
  por aluno, o aluno não lê as dos outros nem aprova, e fechar a edição publica as aprovadas);
- a fase 3: a **monitoria** (só o instrutor escolhe monitor; quem não é monitor não vê os pedidos de ajuda; o aluno não
  se faz monitor nem inventa ajudas gravando o próprio progresso; o monitor vê o "Não entendi" do colega com a aula,
  avisa que vai ajudar, o colega e a Sala ao vivo recebem o aviso, e cada ajuda conta uma vez só);
- um arquivo de dados está estragado.

Leva menos de 1 minuto. Usa uma pasta temporária e a porta 47199 (para usar outra, veja "Outra porta" abaixo).

## Teste com a turma inteira (20 alunos ao mesmo tempo)

```
npm run teste:sala            (20 alunos)
npm run teste:sala -- 5       (5 alunos, mais rápido)
```

No Linux sem tela: `xvfb-run -a npm run teste:sala`.

Abre o programa de verdade 21 vezes no mesmo computador, cada um com a sua pasta de dados: 1 computador do instrutor
e 20 computadores de aluno ligados a ele. Eles usam o sistema ao mesmo tempo:
- **Cadastro e aula:** a instrutora cadastra os 20 alunos pelo Painel e cria uma aula. Todos entram, fazem a aula,
  salvam um documento e gravam digitação.
- **E-mail:** todos criam conta no Correio e mandam e-mails uns aos outros.
- **Sala ao vivo:** a instrutora acompanha, pausa as telas e manda mensagens.
- **Ajuda e papelada:** metade da turma aperta "🙋 Não entendi" (a Sala ao vivo e "Onde a turma trava" mostram), a
  instrutora abre o relatório da turma e libera o Nível 2 para a turma da manhã.
- **Situações de problema:**
  - todos saem e entram de novo;
  - a instrutora fecha e reabre o programa;
  - um aluno entra em outro computador;
  - um aluno é removido pelo Painel.
- **Conferência final:** o teste confere no disco do instrutor se nada se perdeu (inclusive a frequência e as aulas
  liberadas) e se nenhum aluno vê os dados de outro.

Cada linha do resultado começa com ✔ (passou) ou ✘ (falhou); no fim aparecem `FALHAS 0` e onde ficaram as capturas
de tela (cada rodada tem a sua pasta, dentro da pasta temporária do sistema). Leva uns 2 minutos. O número de alunos vai
de 5 a 20.

Cuidados:
- precisa da porta 47123 livre: feche antes o Computador Escola que estiver em modo "Computador do INSTRUTOR" (o
  teste avisa se a porta estiver ocupada) ou use outra porta;
- os programas do teste não carregam a IA local, mesmo que haja um modelo na pasta `modelos`;
- com 20 alunos usa uns 6 GB de memória; em computador mais fraco, use menos alunos (`npm run teste:sala -- 5`);
- tudo roda num computador só, então as respostas ficam mais lentas do que numa sala de verdade, onde cada aluno
  tem o próprio computador.

## Ensaio geral: a instrutora e 12 alunos na Praça Escola

```
xvfb-run -a npm run teste:turma12
```

Abre 13 programas de verdade (a instrutora é o servidor; cada aluno tem a sua pasta e entra pela tela de login) e faz,
com os 12 juntos: a Praça (todos se veem, conversa, aceno, megafone), os 3 eventos urgentes (incêndio, enchente do Rio
Madeira e temporal, com cada aluno andando no ritmo do boneco até a ajuda), o Tum-Tum com 12 numa sala, o RH com 3 vagas
(só os 3 melhores contratados e pagos; os outros veem "Não foi desta vez"; "A aula de hoje terminou") e, "uma semana
depois" (fecha e abre tudo; a data da contratação é recuada 7 dias no disco da instrutora), o comunicado urgente do RH
só para os 3 contratados enquanto fazem a Digitação, o expediente e o salário no Banco dos Jogos. Porta 47133, uns 5 GB
de memória, uns 10 minutos. No fim, o RESUMO e a pasta das capturas de tela.

```
npm run teste:expediente
```

As regras do expediente sem tela: o chamado só no dia seguinte e fora da Praça, depois dos minutos de espera; o
instrutor chama na hora; um expediente por dia; a nota e o salário; os contratados guardados no disco.

## Teste das novidades da fase 2 em 3 computadores

```
npm run teste:fase2
```

No Linux sem tela: `xvfb-run -a npm run teste:fase2`.

Abre o programa de verdade 4 vezes: 1 computador do instrutor e 3 computadores de aluno. Confere que **o aluno pode
usar qualquer computador da sala com o mesmo nome e senha** e encontra tudo o que fez:
- **Computador 1:** a Ana entra, põe letra grande e cria o PIN no **Celular**, cadastra um cliente no **Gestão
  Fácil**, salva uma foto no **Editor de Fotos** (cumprindo a **missão da semana** escolhida pela instrutora) e manda
  uma matéria para o **jornal**.
- **Computador 2:** a Ana entra com o mesmo nome e senha e encontra tudo: a missão cumprida (🎯✅), o Celular com letra
  grande pedindo o PIN criado no computador 1 (e o PIN abre), o cliente no Gestão Fácil, a foto nos arquivos, a matéria
  no 📰 Jornal e as medalhas.
- **Gincana:** a instrutora abre a gincana pelo Painel; o convite aparece na tela da Ana (computador 2) e do Bruno
  (computador 3); os dois jogam as 6 rodadas (5 perguntas e 1 tarefa) e o pódio aparece nos três computadores.
- **Computador 3:** a Ana entra e encontra a gincana e as medalhas ganhas no computador 2, o Celular e a missão.
- **Painel:** a instrutora vê quem cumpriu a missão, aprova a matéria, monta o jornal com os destaques e fecha a
  edição; a Ana vê a matéria publicada.
- **Onde os dados ficam:** tudo no disco do computador do instrutor, e nada nos computadores dos alunos (nem no
  armazenamento do navegador deles).

Leva uns 3 minutos e usa a porta 47123 (ou outra, como no teste com 20 alunos: `PORTA=47130 npm run teste:fase2`).

## Teste das novidades da fase 3 em 3 computadores

```
npm run teste:fase3
```

No Linux sem tela: `xvfb-run -a npm run teste:fase3`.

Abre o programa de verdade 4 vezes (1 instrutor e 3 alunos) e confere:
- **Computador 1:** a Ana abre o MEI no Portal do Empreendedor, publica um anúncio com foto na Feira Online e preenche
  um formulário em PDF.
- **Computador 2:** a Ana entra com o mesmo nome e senha e encontra o MEI (CNPJ de treino), o anúncio com a foto em
  "Meus anúncios" e o PDF preenchido.
- **Monitoria:** a instrutora escolhe o Bruno como monitor pelo Painel; a Ana (computador 2) aperta "🙋 Não entendi"; o
  pedido chega no 💁 do Bruno (computador 3), que clica em "Vou ajudar"; a Ana recebe na tela "Bruno Lima, monitor(a)
  da turma, está vindo te ajudar!", a Sala ao vivo da instrutora mostra quem está indo ajudar e, depois do "Já ajudei",
  a ajuda fica contada (e a medalha de monitor) no computador da instrutora.
- **Onde os dados ficam:** tudo no disco do computador da instrutora, nada nos computadores dos alunos.

Leva uns 3 minutos e usa a porta 47123 (ou outra: `PORTA=47130 npm run teste:fase3`).

## Teste da Praça Escola em 3 computadores

```
npm run teste:praca
```

Abre o programa de verdade em 3 computadores (a instrutora e dois alunos, a Ana e o Bruno, que é monitor) e confere:
- **Abertura (a maquete da cidade em pontos)**: na primeira entrada da sessão, o Bruno vê a abertura por cima do mapa e
  pula no botão "Pular"; a Ana, que já tinha visto nesta sessão, entra direto no mapa.
- **Os dois na praça**: cada um vê o boneco do outro; a Ana anda com as setas e o computador do Bruno vê ela andar; o
  "Bom dia!" da Ana chega na conversa do Bruno (estão perto); o 🙋 do Bruno aparece em cima dele no computador da Ana.
- **Entrevista de emprego**: no primeiro acesso, o Professor Virtual (recrutador) abre a entrevista na tela da Ana; os
  dois respondem e as respostas ficam guardadas no disco da instrutora. A instrutora deixa um retorno de recrutador na
  entrevista da Ana, e ele aparece na praça, na tela dela.
- **A cidade cresce com a turma**: a cidade começa sem prédios acesos; a Ana conclui dois módulos (na turma de 2, ela já
  é a metade) e a horta e a estação acendem na tela do Bruno, que fica sabendo pela conversa; o terreno da Ana vira
  "Sua casa" e, na Rua da Turma, a casa dela aparece pronta e a do Bruno ainda é terreno (tudo guardado no disco da
  instrutora).
- **O que cada prédio faz**: a tarefa do dia da horta conta uma vez por dia para cada aluno (a segunda vez é só treino) e
  o Banco, ainda em obra, não tem tarefa.
- **A novela da cidade**: a instrutora abre o capítulo "O barco do Seu Bené sumiu"; o Bruno fica sabendo e vê a pílula
  da novela, a Ana vê as 3 pistas marcadas com 🔎; resposta errada não conta; a Ana acha duas pistas e o Bruno a última,
  e o mistério está resolvido. Mais tarde a instrutora revela o final no coreto: ele aparece na tela dos dois e a Ana
  ganha a medalha 🔎 Detetive da novela (tudo guardado no disco da instrutora).
- **Evento urgente**: com o Bruno fora da praça, a instrutora dispara o incêndio na lata de lixo; o alarme aparece na tela
  da Ana e o Bruno recebe o pedido de ajuda e vai para a praça. Longe da fonte não dá para encher o balde, e o número
  errado não ajuda; a Ana liga 193 (os Bombeiros vêm de caminhão) e o Bruno responde a pergunta. Enquanto o fogo se
  espalha, os dois enchem o balde e jogam foco por foco; o do poste de luz fica com os Bombeiros. O fogo apaga na tela
  dos dois e os dois ganham a medalha 🚒 Brigada da praça.
- **Moedas**: as da Ana vieram das aulas, do final da novela e do incêndio (no disco da instrutora); a instrutora vê as
  moedas de cada aluno na Rua da Turma, o Bruno vê só as dele, e o saldo aparece no 💰 da barra de tarefas.
- **Hora da Praça e eventos especiais**: com o horário das aulas guardado, a instrutora testa a Hora da Praça; o Bruno,
  fora da praça, recebe o convite "⏰ Hora da Praça Escola!" e o recado do Professor Virtual, e a pílula ⏰ aparece nos
  dois computadores. A Ana dá 10 moedas para a vaquinha da festa (sai da carteira dela, no disco da instrutora) e o
  Bruno vê a vaquinha; a festa começa e aparece nos dois, com o Professor Virtual no coreto.
- **Jogo da velha** entre os dois computadores: cada um joga na sua vez, a conversa conta quem ganhou e a vencedora
  ganha a medalha (guardada no computador da instrutora).
- **A instrutora na praça**: vê os dois em "Na praça agora" e a cidade da turma deles, fala no megafone (aparece no
  mapa dos dois), liga "só frases prontas" (o campo de escrever some e texto livre é recusado), silencia e libera a Ana,
  fecha e abre a praça.
- **3D ou 2D**: a praça está em 3D (isométrica, com prédios e árvores em pé) nos três computadores; a instrutora põe em
  2D e a Ana e o Bruno passam a ver o mapa de cima na hora (a escolha fica no disco dela); depois volta para 3D.
- **Mural e votação** guardados no computador da instrutora; encerrada a votação, o Lote da turma vira "Obra" na tela da
  Ana.
- **Chamar todos**: o Bruno, que fechou a praça, recebe o convite "Todo mundo para a praça!", volta e vai para perto da
  fonte (a Ana, que estava lá, também vai).
- **Onde os dados ficam:** tudo no disco do computador da instrutora, nada nos computadores dos alunos.

Leva uns 3 minutos e usa a porta 47123 (ou outra: `PORTA=47130 npm run teste:praca`).

## Teste do Restaurante do Digão (1 computador)

```
npm run teste:restaurante
```

A instrutora, com o programa de verdade:
- na Praça, o prédio da lanchonete se chama "Restaurante do Digão"; clicando nele, o boneco vai até a porta e aparece
  "Jogar", com o crédito à Molleindustria (licença CC BY-NC-SA 3.0); o jogo vem com o arquivo de licença;
- a janela abre o jogo (o Flash roda com o Ruffle, sem internet, num quadro à parte) e ele desenha na tela; os créditos
  ficam embaixo; passa da abertura, chega ao menu e começa um jogo novo (a fazenda aparece);
- o jogo avisa a janela a cada mês (o saldo, o ano e o mês), em ordem, até o fechamento do 1º ano (mês 12): é o que o
  placar dos jogos usa para pagar moedas; embaixo do jogo, a instrutora vê como os alunos ganham moedas;
- minimizada, a janela pausa o jogo; de volta, ele continua; fechada, o jogo some; sem erros na tela.

Leva uns 2 minutos (o 1º ano do jogo leva uns 40 segundos). As fotos ficam na pasta indicada no fim (a porta, a abertura, o menu, a fazenda e a sede).

## Teste do jogo Do Campo ao Balcão em 3 computadores

```
npm run teste:negocio
```

A instrutora e dois alunos (Ana e Bruno), com o programa de verdade:
- a instrutora abre o jogo (a turma é uma empresa só) e os dois recebem o convite e entram;
- ela escolhe quem faz o quê: a Ana fica com o campo (roça, pasto, veterinário, transporte e frigorífico) e o Bruno com
  a cidade (compras, chapeiro, caixa e gerente); o resto, a IA faz;
- o tempo anda sozinho e os dois veem o mesmo dia e hora; a Ana vê o pasto e não as contas, o Bruno vê a lanchonete e
  não o pasto; cada um vê a cena animada do seu setor; o Bruno (gerente) manda um atendente para o salão e a Ana
  separa um boi pelo nome; a Ana não consegue mudar o preço da lanchonete (não é a função
  dela);
- o Bruno faz um pedido de 500 hambúrgueres para a Logística, a Ana manda o caminhão e marca como feito; a conversa chega;
- o Bruno (caixa) digita o pedido do cliente e atende a fila; a doença no rebanho chega para a Ana, que trata;
- o termômetro e o voto da turma, a pausa (ninguém mexe), o resultado no fim para os dois (guardado no disco da
  instrutora) e nada guardado nos computadores dos alunos.

Leva uns 2 minutos e usa a porta 47124 (ou outra: `PORTA=47131 npm run teste:negocio`).

## Teste do Agar da Turma em 3 computadores

```
npm run teste:agar
```

A instrutora e dois alunos (Ana e Bruno, da turma Manhã), com o programa de verdade:
- o prédio do Agar (🟢) aparece na Praça da Ana; ela clica nele, o boneco vai até a porta e ela entra na arena;
- o Bruno entra também: os dois estão na mesma arena (a da Manhã), com 8 robôs, e o ranking dos dois mostra os dois;
- a bolinha da Ana anda atrás do mouse (a arena anda no computador da instrutora) e a tecla Espaço chega no jogo;
- a faixa "🏆 Rodada 1 valendo moedas" aparece com o tempo; a instrutora encurta a rodada e a Ana vê o quadro "Fim da
  rodada"; no Restaurante do Digão, a Ana fecha o 1º ano com lucro e as 5 moedas chegam na carteira dela; a instrutora
  abre o Placar dos jogos, vê Ana e Bruno no ranking e premia o pódio do dia (+20 para a Ana, +10 para o Bruno); a Ana
  abre o placar e vê o pódio premiado e quanto já ganhou hoje;
- a instrutora vê "Manhã: 2 alunos jogando", assiste à arena inteira e vê os dois; desliga os robôs (só gente);
- a instrutora fecha a arena: os dois saem e veem "fechada" (o botão Jogar apaga e o Bruno não consegue entrar); ela
  abre de novo e a Ana volta;
- quem fecha a janela sai da arena; nada fica guardado nos computadores dos alunos; sem erros nas telas.

Leva uns 2 minutos e usa a porta 47126 (ou outra: `PORTA=47132 npm run teste:agar`).

## As regras do Agar da Turma (rápido, sem tela e sem rede)

```
npm run teste:agar-regras
```

As regras sozinhas, com um relógio de mentira (1 segundo): andar atrás do mouse, comer a comida, dividir (Espaço),
soltar massa (W), o vírus, comer um colega (e quase do mesmo tamanho, ninguém come ninguém), os robôs (completam até 10,
não caçam aluno e encolhem quando ficam grandes), as arenas separadas por turma, a arena fechada pelo instrutor, o
instrutor assistindo, quem some sai e a arena vazia some. No fim, 20 alunos jogando 10 vezes por segundo: confere que o
computador do instrutor dá conta e que cada resposta é pequena.


## Teste da Cobrinha da Turma em 3 computadores

```
npm run teste:cobrinha
```

Igual ao do Agar, com a Ana e o Bruno (turma Manhã): o prédio da Cobrinha (🐍) aparece na Praça e a Ana entra por ele;
os dois ficam na mesma arena (com 6 robôs); a cobrinha da Ana vira para onde o mouse aponta e segurar o Espaço acelera;
a instrutora assiste à arena inteira, desliga os robôs, fecha a arena (os dois saem e veem "fechada") e abre de novo;
quem fecha a janela sai; nada fica nos computadores dos alunos; sem erros nas telas. Leva uns 2 minutos e usa a porta
47127 (ou outra: `PORTA=47133 npm run teste:cobrinha`).

## As regras da Cobrinha da Turma (rápido, sem tela e sem rede)

```
npm run teste:cobrinha-regras
```

As regras sozinhas, com um relógio de mentira (1 segundo): virar atrás do mouse, o corpo seguindo a cabeça, comer e
crescer, acelerar (anda mais, fica menor e deixa bolinhas; pequena demais não acelera), bater a cabeça no corpo de outra
(morre, conta o abate e vira comida), cabeça com cabeça (a menor perde), os robôs (desviam e não perseguem aluno), as
arenas por turma, a arena fechada, o instrutor assistindo, quem some e 20 alunos grandes jogando.

## A trava das funções da Praça (rápido, sem tela)

```
npm run teste:praca-funcoes
```

Confere o catálogo (F01 a F39 sem buracos, todo prédio e todo pedido da Praça com dono), que por padrão só o ambiente e os 3
jogos funcionam (cada pedido de função desligada é recusado com o número dela e o estado sai sem a parte dela) e que ligar uma
função (`CE_PRACA_FUNCOES=F01`) liberta só ela. **Os testes das funções da Praça** (`teste:perigos`, `teste:praca`, `teste:sala`,
`teste:fase2`, `teste:fase3`, o servidor da sala) ligam todas com `CE_PRACA_FUNCOES=todas`. Documentação: `docs/PRACA-ESCOLA.md`.

## A sincronização do progresso (rápido, sem tela; e a janela no programa)

```
npm run teste:sincronia
xvfb-run -a npm run teste:sincronia-tela
```

O primeiro testa sozinho (o servidor de referência sobe numa porta local, sem internet): o código do aluno com
conferência, a mesclagem (aulas, medalhas, moedas pagas nos dois lados contadas uma vez, liberações do instrutor), o
cartão de progresso (ida e volta, cartão estragado, importar duas vezes), dois lugares convergindo sem criar moedas,
ganhos feitos ao mesmo tempo somando, senha errada, desligada por padrão e sem internet (fica pendente, nada se perde).
O segundo abre o programa de verdade: códigos na janela, cartão gravado em arquivo e importado, configuração sem devolver a senha.

## As regras do placar dos jogos (rápido, sem tela e sem rede)

```
npm run teste:placar-regras
```

As regras do placar sozinhas, com um relógio de mentira (1 segundo): o pódio de uma rodada paga 15, 10 e 5 (uma vez
só), o limite de 45 por dia em cada jogo, robôs e o professor fora, os prêmios pendentes guardados no disco do
instrutor; no Restaurante do Digão, o ano fechado com lucro paga 5 (até 3 por dia), ano parado (sem fazer nada), com
prejuízo ou falido não conta, jogo novo é percebido, o pódio do dia (20, 10, 5) uma vez por turma e sozinho no dia
seguinte. No fim, rodadas de verdade nas arenas do Agar e da Cobrinha: o pódio sai no fim da rodada e quando o professor
fecha a arena, e as rodadas podem ser desligadas.

## Eventos urgentes no mapa (rápido, sem tela e sem rede)

```
npm run teste:perigos
```

Confere as regras dos eventos urgentes da Praça Escola com um relógio de mentira (leva 1 segundo): o fogo começa na lata
de lixo, pula para o poste de luz e se espalha; água no poste é recusada; o balde só vai no foco do lado do boneco; o 193
traz os Bombeiros, que apagam o poste; só com balde, sem Bombeiros, o poste continua pegando fogo. Na enchente, a água
começa na feira e não dá para andar nela; a areia está na obra (a praia alagou); cada saco faz a água descer; o 199 traz
o caminhão de areia; sem sacos, a água volta a subir; encerrado o evento, o mapa volta ao normal. Na chuva forte, as
árvores caem na rua sem nunca fechar o caminho para um lugar; longe da árvore não dá para avisar; o aviso chama a equipe
da Defesa Civil, que tira a árvore e abre a rua; árvore sem aviso deixa o temporal mais perigoso. E, no modo de teste,
os colegas de demonstração andam até a fonte, carregam o balde e jogam água nos focos.

## Emojis que o Windows 10 desenha (rápido, sem tela)

```
npm run teste:emojis
```

Os ícones e figuras do programa são emojis, e quem desenha é a fonte do Windows. A do Windows 10 vai até o Emoji 12.0:
um emoji mais novo aparece como um quadradinho, e os desenhos novos de pessoa (como 🧑‍🏫, que deveria ser um professor)
aparecem separados, 🧑 e 🏫 lado a lado. Este teste lê todos os arquivos do programa e aponta, com arquivo e linha,
qualquer emoji assim. Rode sempre que mudar ou criar aulas, sites e programas.

## Outra porta

| Onde | Teste com 20 alunos | Teste do servidor |
|---|---|---|
| PowerShell (Windows) | `$env:PORTA=47130; npm run teste:sala` | `$env:PORTA_TESTE=47200; npm run teste:servidor` |
| Prompt de Comando (Windows) | `set PORTA=47130&& npm run teste:sala` | `set PORTA_TESTE=47200&& npm run teste:servidor` |
| Linux / macOS | `PORTA=47130 npm run teste:sala` | `PORTA_TESTE=47200 npm run teste:servidor` |

## Teste do Escape Room do Prof. Lúmen (jogo de uma pessoa só)

```
npm run teste:escape
```

Instrutora + a Ana: o prédio do Escape Room (🔐) aparece na Praça (a Estação ficou menor, ao lado), a Ana clica nele e abre
o jogo; no modo Detetive a dica custa 30 s; o tempo que sobrou vira reais no Banco dos Jogos; o teste joga do início ao fim pela tela (cadeado 5816, verde/roxo/laranja,
cartão, senha PIXEL, relógio 3:45, cristal e porta da cúpula) e confere a vitória e o resultado na janela. Porta 47128
(ou `PORTA=47199 npm run teste:escape`).

## As regras do Escape Room (rápido, sem tela)

```
npm run teste:escape-regras
```
- `banco-jogos.js` (sem tela): faixas em reais, XP, níveis, bônus e prêmios, limite diário, Digão, cédulas e moedas, extrato e retirada do Banco dos Jogos. `banco-jogos-tela.js` (Electron): o prédio na Praça, a janela e o painel da instrutora; o lado do aluno (retirar) está no `sala-agar.js`.
- `rh-regras.js` (sem tela) e `sala-rh.js` (instrutora + 2 alunos, provas 7x mais rápidas com `CE_RH_ESCALA=0.15`): a seleção do RH, da sala de espera à contratação.
