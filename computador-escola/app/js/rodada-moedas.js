// Rodadas valendo moedas, na tela do Agar da Turma e da Cobrinha da Turma: a faixa no alto da arena com o tempo que
// falta e os três primeiros da rodada; quando a rodada termina, o pódio (com as moedas de cada um). Na entrada do jogo,
// a regra da rodada e o botão do placar; para o professor, ligar ou desligar as rodadas e escolher a duração.
// As regras ficam em agar-regras.js e cobrinha-regras.js; as moedas, em placar-regras.js (pagas por premios.js).
window.CE = window.CE || {};

(function () {
  const MEDALHA = ['🥇', '🥈', '🥉'];
  const relogioTexto = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const numero = (n) => Math.round(Number(n) || 0).toLocaleString('pt-BR');

  CE.rodadaMoedas = {
    // A faixa e o pódio, por cima da arena (palco). Cada resposta da arena traz r.rodada.
    criar({ palco }) {
      const faixa = CE.el('div', { class: 'rm-faixa', 'data-rodada': '', hidden: true });
      const podioEl = CE.el('div', { class: 'rm-podio', role: 'status', 'data-podio': '', hidden: true });
      palco.append(faixa, podioEl);
      let info = null, fim = null, visto = null, esconderEm = 0;
      function desenhar() {
        if (!info || info.resta == null) { faixa.hidden = true; return; }
        const lideres = (info.lideres || []).map((l, i) => CE.el('span', { class: 'rm-lider' + (l[3] ? ' eu' : '') }, `${MEDALHA[i]} ${l[1]} ${l[0]} ${numero(l[2])}`));
        faixa.replaceChildren(
          CE.el('strong', {}, `🏆 Rodada ${info.n} valendo moedas`),
          CE.el('span', { class: 'rm-tempo', 'data-tempo': '' }, `⏱️ ${relogioTexto(fim - performance.now())}`),
          ...lideres);
        faixa.hidden = false;
      }
      function mostrarPodio(p) {
        const lista = p.lista || [];
        const eu = lista.find((x) => x[5]);
        podioEl.replaceChildren(...[
          CE.el('strong', {}, `🏁 Fim da rodada ${p.n}!`),
          lista.length
            ? CE.el('ol', {}, ...lista.map((x) => CE.el('li', { class: x[5] ? 'eu' : '' },
              `${MEDALHA[x[3] - 1]} ${x[1]} ${x[0]} · ${numero(x[2])}`,
              x[4] ? CE.el('b', {}, ` +${x[4]} 💰`) : x[4] === 0 ? CE.el('small', {}, ' (já ganhou o máximo de hoje)') : null)))
            : CE.el('p', {}, `Sem pódio desta vez: para valer moedas, pelo menos ${(info && info.minimo) || 2} alunos precisam crescer na rodada (chegar a ${numero((info && info.minPontos) || 0)} de tamanho ou mais).`),
          eu ? CE.el('p', { class: 'rm-voce' }, eu[4] ? `🎉 Parabéns! Você ganhou ${eu[4]} moedas.` : 'Você ficou no pódio! As moedas deste jogo de hoje já chegaram no máximo.') : null,
        ].filter(Boolean));
        podioEl.hidden = false;
        esconderEm = performance.now() + 8000;
        if (eu && eu[4]) {
          if (CE.comemorar) CE.comemorar('pequena');
          if (CE.premios) CE.premios.buscar();
        }
      }
      const timer = setInterval(() => { desenhar(); if (!podioEl.hidden && performance.now() > esconderEm) podioEl.hidden = true; }, 500);
      return {
        atualizar(r) {
          info = r || null;
          if (!info) { faixa.hidden = true; return; }
          fim = info.resta == null ? null : performance.now() + info.resta;
          const p = info.podio;
          if (p) {
            const chave = `${p.n}:${p.em}`;
            if (visto === null) visto = chave; // quem acabou de entrar não vê de novo o pódio de antes
            else if (chave !== visto) { visto = chave; mostrarPodio(p); }
          } else if (visto === null) visto = '';
          desenhar();
        },
        esconder() { info = null; visto = null; faixa.hidden = true; podioEl.hidden = true; },
        parar() { clearInterval(timer); },
      };
    },
    // Na entrada do jogo: a regra da rodada e o botão do placar.
    entrada(e) {
      if (!e) return null;
      const v = e.valores || [15, 10, 5];
      return CE.el('div', { class: 'rm-entrada' },
        CE.el('p', { class: 'rm-regra', 'data-rodadas': e.rodadas ? 'ligadas' : 'desligadas' }, e.rodadas
          ? `🏆 Rodadas de ${String(e.rodadaMin).replace('.', ',')} min valendo moedas: no fim de cada uma, o pódio (o maior tamanho na rodada) ganha 🥇 ${v[0]}, 🥈 ${v[1]} e 🥉 ${v[2]} moedas. Vale com 2 alunos ou mais (quem não cresce não entra no pódio).`
          : '🏆 As rodadas valendo moedas estão desligadas agora.'),
        CE.el('button', { class: 'botao secundario pequeno', type: 'button', 'data-acao': 'abrir-placar', onclick: () => CE.janelas.abrir('placar') }, '🥇 Placar de hoje'));
    },
    // Para o professor: ligar ou desligar as rodadas e a duração delas.
    opcoesProfessor(e, configurar) {
      const marca = CE.el('input', { type: 'checkbox', 'data-campo': 'rodadas' });
      marca.checked = !!e.rodadas;
      marca.addEventListener('change', async () => {
        await configurar({ rodadas: marca.checked });
        CE.avisar(marca.checked ? '🏆 Rodadas valendo moedas ligadas: o pódio de cada rodada ganha moedas.' : 'Rodadas valendo moedas desligadas.');
      });
      const minutos = CE.el('select', { class: 'campo', 'data-campo': 'rodada-min' }, ...[3, 5, 10, 15].map((m) => CE.el('option', { value: String(m) }, `${m} minutos`)));
      minutos.value = String([3, 5, 10, 15].includes(Math.round(e.rodadaMin)) ? Math.round(e.rodadaMin) : 5);
      minutos.addEventListener('change', async () => { await configurar({ rodadaMin: Number(minutos.value) }); CE.avisar(`⏱️ Cada rodada agora dura ${minutos.value} minutos.`); });
      const v = e.valores || [15, 10, 5];
      return [
        CE.el('label', { class: 'ag-opcao' }, marca, ` Rodadas valendo moedas (o pódio ganha 🥇 ${v[0]}, 🥈 ${v[1]} e 🥉 ${v[2]})`),
        CE.el('label', { class: 'ag-opcao' }, 'Cada rodada: ', minutos),
      ];
    },
  };
})();
