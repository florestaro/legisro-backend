# Relatório: Praça Escola com 12 alunos, RH com 3 vagas e o expediente (dezembro de 2026)

## O que foi feito

**1. Eventos coletivos e convivência de volta na Praça.** Estavam desligados desde a reorganização das funções. Foram religados:
conversa (F01), gestos e mão levantada (F02), megafone da instrutora (F03), chamar todos para a fonte (F04),
🔥 incêndio na lata de lixo (F11), 🌊 enchente do Rio Madeira (F12) e ⛈️ temporal (F13). Os eventos foram ajustados para turmas
grandes: com 12 alunos eles acabavam em 4 a 7 segundos. Agora pedem de **20 segundos a 1 minuto de trabalho em equipe**: ligar
para o número certo e acertar a pergunta continuam valendo, mas quem resolve é **carregar o balde, a areia e a mercadoria**.

**2. RH com vagas.** A instrutora escolhe quantas vagas a seleção tem (**3**, se não mudar; de 1 a 10). Os **3 melhores** da
prova são contratados e **só eles recebem** o pagamento no Banco dos Jogos (R$ 0,50 por ponto da média e mais R$ 20 de destaque
para o 1º lugar). Os outros veem a nota, o lugar e **"Não foi desta vez"**, com os nomes de quem ficou com as vagas. No fim,
todos veem **"🔔 A aula de hoje terminou"**. Os contratados ficam guardados no computador da instrutora.

**3. O expediente (aulas seguintes).** Numa aula **em outro dia**, depois de **10 minutos**, enquanto o contratado faz os
exercícios normais (fora da Praça), aparece por cima de tudo:

> 🚨 **COMUNICADO URGENTE DO RH** 🚨
> 📜 Ana, o RH chamou você para prestar o seu horário de trabalho!

Ele ouve o aviso em voz alta e escolhe "💼 Ir trabalhar agora" ou "Daqui a pouco (2 min)". No expediente, bate o ponto e digita
**3 ordens de serviço da área** em que foi contratado, em 6 minutos e sem colar. São 4 áreas, com textos de Rondônia:
- 📜 **Cartório** (Escrevente do Cartório): certidões e protocolos;
- 🛒 **Caixa do mercado** (Operador de Caixa): cupons e fechamento de caixa;
- 🏥 **Recepção do Posto de Saúde** (Recepcionista): fichas de paciente;
- 🗂️ **Escritório** (Auxiliar Administrativo): ofícios e atas.

Recebe **R$ 0,30 por ponto** (até R$ 30) no Banco dos Jogos, com um expediente por dia.

A instrutora vai em RH → **"👷 Funcionários e expediente"**. Lá ela vê quem trabalhou hoje, **chama na hora** (um ou todos),
muda os minutos de espera, desliga o chamado automático ou dispensa um funcionário.

## A verificação com 12 alunos

O teste `npm run teste:turma12` abre **13 programas de verdade**: o computador da instrutora e 12 de alunos, cada um com a sua
pasta e entrando pela tela de login, como na sala. Resultado: **todas as verificações passaram (FALHAS 0)**.

| Etapa | O que aconteceu |
|---|---|
| Entrada | A instrutora cadastra os 12; cada um entra com o seu nome e a sua senha; a Sala ao vivo mostra os 12 |
| Praça | Cada computador vê os 12; o "Bom dia!" de cada um chega nos colegas; aceno; o megafone chega nos 12 |
| 🔥 Incêndio | Alarme nos 12; todos ligam 193, respondem e carregam baldes: **salvo em 21 s** |
| 🌊 Rio Madeira | Ligam 199 e carregam sacos de areia até a barreira: **salvo em 62 s** |
| ⛈️ Temporal | Ligam para a Defesa Civil, avisam as árvores caídas e levam a mercadoria: **salvo em 60 s** |
| 🥁 Tum-Tum | 12 numa sala, 10 rodadas; 3 no pódio com moedas; os 12 recebem no Banco dos Jogos |
| 💼 RH (3 vagas) | Os 12 fazem as 5 provas; **Ana, Bruno e Carla contratados** (R$ 59, R$ 38 e R$ 35); os outros 9 veem "Não foi desta vez" e **não recebem**; os 12 veem "A aula de hoje terminou" |
| 📣 Uma semana depois | Tudo fecha e abre de novo. Os 3 contratados continuam guardados. Na Digitação, **só os 3** recebem o comunicado; os outros 9 seguem a aula |
| 💼 Expediente | Ana: nota 100, R$ 30. Bruno: nota 60, R$ 18. Carla adiou, a instrutora clicou em "📣 Chamar" e ela fez nota 85, R$ 25,50. O painel mostra os 3 com "✅ trabalhou hoje". Ninguém é chamado duas vezes no mesmo dia |
| Erros | Nenhum erro de JavaScript nas 13 telas |

Os testes antigos também passaram: as regras do RH, o expediente, as funções da Praça, os perigos, o placar, o Banco dos Jogos,
o Tum-Tum, os emojis do Windows 10, a Praça em 3 computadores, o RH em 3 computadores, o Escape Room e o Banco na tela.

Capturas do ensaio estão na pasta [`relatorio-turma12/`](relatorio-turma12/): o incêndio salvo, a contratada, quem não foi
contratado, o comunicado urgente, o expediente e o painel da instrutora.

## Como usar na igreja

1. **Na aula da seleção:** a instrutora abre o RH, confere a vaga e o número de vagas (3) e clica em abrir. Os alunos entram pelo
   prédio do RH na Praça. Quando todos entram, a prova começa sozinha. No fim, os 3 melhores são contratados e a aula termina.
2. **Nas aulas seguintes:** não precisa fazer nada. Depois de 10 minutos de aula, os contratados recebem o comunicado enquanto
   fazem os exercícios. Para chamar na hora, vá em RH → "👷 Funcionários e expediente" → "📣 Chamar".
3. **Eventos da Praça:** com a turma na Praça, a instrutora dispara o incêndio, a enchente ou o temporal pelo painel da Praça.
