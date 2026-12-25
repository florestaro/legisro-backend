# Tum-Tum — quiz de batimentos do coração

Todos os valores são em **BPM** (batimentos por minuto).

## Abrir
- **Sozinho:** duplo clique em `index.html` (a fonte pixel vem da internet; sem rede o jogo usa fonte comum).
- **Em turma:** duplo clique em `abrir-sala.cmd` (precisa do Node). A janela mostra o endereço que os outros
  computadores da rede abrem. Um cria a sala, os outros entram com o código de 4 números (até 60 jogadores).
  Na primeira vez o Windows pode perguntar se libera o Node na rede: é preciso permitir na rede privada.

## Modos
| Modo | O que fazer | Tempo |
|---|---|---|
| Quantos BPM? | 4 alternativas | 10 s |
| Duelo | qual dos dois bate mais rápido | 10 s |
| Toque no ritmo | 6 toques no ritmo do coração | 15 s |
| De quem é? | ouve o som e vê o traçado | 10 s |
| Fila do coração | 4 bichos do mais lento ao mais rápido | 15 s |
| Onde fica? | toca no lugar do coração | 10 s |

**Pontos:** certa = 100 + 10 por segundo que sobrou. Em ritmo, onde e fila há meio-acerto (os dois valores são
multiplicados pela precisão). Há também o **modo vídeo** (roda sozinho, para gravar a tela).

## Arquivos
- `dados.js` banco (`nome|BPM|desenho|curiosidade`) · `modos.js` sorteio e nota · `sala-regras.js` salas e pontos
- `jogo.js` cena e som · `sala.js` telas da partida · `servidor.js` modo em turma · `testes-sala.js` (`node testes-sala.js`)
- `arte.js` e `anatomia.js` desenho dos bichos (silhuetas do PhyloPic, domínio público: `CREDITOS.md`)

## Levar para o Computador Escola
`modos.js` e `sala-regras.js` já seguem o molde dos jogos da Praça (regras sem rede e sem tela). Falta: os canais
`tumtum:*` em `src/canais.js` e `app/js/api.js`, trocar o `chamar()` de `sala.js`, a janela e o prédio na Praça.

## Atenção
- **Fontes (conferência de 24/12/2026):** das 234 referências, 80 têm fonte que confirma o valor, 32 têm só fonte
  indireta (anestesia, outra espécie, medida parecida) e **122 não têm fonte conferida**. O jogo mostra isso
  embaixo de cada resposta. Dados em `fontes.js`; a pesquisa completa (inclusive o que não consegui abrir), em
  `pesquisa.json`. Antes de ensinar como fato, completar ou retirar as que faltam.
- Inspirado num reel de @peek.a.bit; código e textos próprios.

## No Computador Escola (feito em 25/12/2026)
- Os arquivos estão em `app/jogos/tumtum/` (o `servidor.js` e o `abrir-sala.cmd` ficaram de fora: quem faz a sala é o
  servidor do Computador Escola). Abre pelo prédio 💓 da Praça (entre a Estação e o Escape Room).
- `sala-regras.js`: ganhou `aoTerminar` (o placar final de cada partida vai para o placar dos jogos), `papel` e `partida`
  em cada sala, e `premio` no estado do fim. `sala.js`: dentro do Computador Escola (num quadro), `chamar()` manda tudo
  para a janela (postMessage), que chama os canais `tumtum:*`; o nome não é pedido; a tela final mostra o prêmio.
- Moedas: veja "Tum-Tum" no README do Computador Escola (pódio 15/10/5 em turma e Banco dos Jogos pela % de acertos,
  partidas de 10 rodadas ou mais).
