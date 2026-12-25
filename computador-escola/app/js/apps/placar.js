// "Placar dos jogos": quem ganhou moedas hoje nos jogos da turma. Os pódios das rodadas do Agar e da Cobrinha, o
// ranking do Restaurante do Digão (quantos anos cada um fechou com lucro, e o maior saldo) e, para o aluno, quanto
// ele já ganhou hoje em cada jogo (cada jogo tem um máximo por dia). O instrutor escolhe a turma e premia o pódio
// do Digão de hoje (se ele esquecer, o pódio é premiado sozinho no dia seguinte). Regras em placar-regras.js.
window.CE = window.CE || {};

(function () {
  const MEDALHA = ['🥇', '🥈', '🥉'];
  const numero = (n) => Math.round(Number(n) || 0).toLocaleString('pt-BR');
  const reais = (n) => (n == null ? '—' : `R$ ${numero(n)}`);
  const hora = (em) => new Date(em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  CE.registrarApp({
    id: 'placar', nome: 'Placar dos jogos', icone: '🥇', semIcone: true, largura: 760, altura: 600,
    abrir(corpo) {
      corpo.classList.add('placar-app');
      const instrutor = CE.sessao.usuario && CE.sessao.usuario.papel === 'instrutor';
      let turma, estado = null, fechou = false, chave = '';

      async function atualizar() {
        try {
          const r = await CE.api.chamar('placar:estado', instrutor && turma !== undefined ? { turma } : {});
          if (fechou) return;
          const k = JSON.stringify(r);
          if (k === chave) return;
          chave = k; estado = r; turma = r.turma;
          desenhar();
        } catch (e) {
          if (!fechou && !estado) corpo.replaceChildren(CE.el('p', { class: 'pl-vazio' }, `⚠️ ${e.message || 'Sem conexão com o computador do instrutor.'}`));
        }
      }
      async function premiar() {
        try {
          estado = await CE.api.chamar('placar:premiar-digao', { turma });
          chave = JSON.stringify(estado);
          CE.avisar('🍔 Pódio do Restaurante do Digão premiado! As moedas chegam nos computadores dos alunos.');
          desenhar();
        } catch (e) { CE.avisar(e.message); }
      }

      function desenhar() {
        const e = estado, R = e.regras;
        const partes = [CE.el('h2', {}, '🥇 Placar dos jogos de hoje')];
        if (instrutor) {
          const lista = [...new Set([...(e.turmas || []), e.turma])];
          const sel = CE.el('select', { class: 'campo', 'data-campo': 'turma-placar', onchange: () => { turma = sel.value; chave = ''; atualizar(); } },
            ...lista.map((t) => CE.el('option', { value: t }, t || 'Sem turma')));
          sel.value = e.turma;
          partes.push(CE.el('label', { class: 'pl-turma' }, 'Turma: ', sel));
        } else {
          partes.push(CE.el('p', { class: 'pl-nota' }, `Turma ${e.turma || '(sem turma)'} · quem vence ganha moedas na carteira (💰).`));
          partes.push(CE.el('ul', { class: 'pl-meus', 'data-placar': 'meus' }, ...Object.entries(e.meus || {}).map(([j, m]) =>
            CE.el('li', {}, CE.el('span', {}, `${R[j].icone} ${R[j].nome}`), CE.el('strong', {}, `${m.ganhou} de ${m.limite} moedas hoje`)))));
        }

        // O Restaurante do Digão: o ranking do dia.
        const d = e.digao, rd = R.digao;
        const linhas = d.ranking.filter((r) => r.anos > 0);
        partes.push(CE.el('section', { class: 'pl-bloco', 'data-placar': 'digao' },
          CE.el('h3', {}, `${rd.icone} ${rd.nome}`),
          CE.el('p', { class: 'pl-regra' }, `Cada ano fechado com lucro (mais dinheiro do que no começo do ano) vale +${rd.ano} moedas (até ${rd.anosDia} por dia). No fim do dia, o pódio da turma (o maior saldo ao fechar um ano com lucro) ganha 🥇 ${rd.podio[0]}, 🥈 ${rd.podio[1]} e 🥉 ${rd.podio[2]}.`),
          linhas.length
            ? CE.el('ol', { class: 'pl-lista' }, ...linhas.map((r, i) => CE.el('li', { class: r.eu ? 'eu' : '' },
              CE.el('span', {}, `${MEDALHA[i] || `${i + 1}º`} ${r.avatar} ${r.nome}`),
              CE.el('span', {}, `${r.anos === 1 ? '1 ano' : `${r.anos} anos`} · maior saldo ${reais(r.melhor)}`))))
            : CE.el('p', { class: 'pl-vazio' }, 'Ninguém fechou um ano do jogo hoje ainda.'),
          instrutor
            ? (d.premiado
              ? CE.el('p', { class: 'pl-ok' }, '✅ O pódio de hoje desta turma já foi premiado.')
              : CE.el('button', { class: 'botao', type: 'button', 'data-acao': 'premiar-digao', disabled: !d.pode, onclick: premiar }, '🏆 Premiar o pódio de hoje'))
            : d.premiado ? CE.el('p', { class: 'pl-ok' }, '✅ O professor já premiou o pódio de hoje.') : null,
          instrutor && !d.premiado && !d.pode ? CE.el('p', { class: 'pl-nota' }, `Precisa de pelo menos ${rd.minimo} alunos com um ano fechado hoje.`) : null));

        // As rodadas do Agar e da Cobrinha.
        for (const j of ['agar', 'cobrinha']) {
          const rj = R[j], lista = e.podios.filter((p) => p.jogo === j);
          partes.push(CE.el('section', { class: 'pl-bloco', 'data-placar': j },
            CE.el('h3', {}, `${rj.icone} ${rj.nome}`),
            CE.el('p', { class: 'pl-regra' }, `Rodadas de ${rj.rodadaMin} minutos: o pódio (maior tamanho na rodada) ganha 🥇 ${rj.podio[0]}, 🥈 ${rj.podio[1]} e 🥉 ${rj.podio[2]} (até ${rj.limiteDia} por dia; precisa de ${rj.minimo} alunos jogando).`),
            lista.length
              ? CE.el('ul', { class: 'pl-rodadas' }, ...lista.map((p) => CE.el('li', {},
                CE.el('small', {}, `Rodada das ${hora(p.em)}`),
                ...p.podio.map((x) => CE.el('span', { class: x.id === CE.sessao.usuario.id ? 'eu' : '' },
                  `${MEDALHA[x.lugar - 1]} ${x.avatar} ${x.nome} (${numero(x.pontos)})${x.moedas ? ` +${x.moedas} 💰` : ''}`)))))
              : CE.el('p', { class: 'pl-vazio' }, 'Nenhuma rodada valendo moedas terminou hoje.')));
        }
        // As partidas do Tum-Tum em turma (sala com código).
        if (R.tumtum) {
          const rt = R.tumtum, lista = e.podios.filter((p) => p.jogo === 'tumtum');
          partes.push(CE.el('section', { class: 'pl-bloco', 'data-placar': 'tumtum' },
            CE.el('h3', {}, `${rt.icone} ${rt.nome}`),
            CE.el('p', { class: 'pl-regra' }, `Partidas em turma de ${rt.rodadasMin} rodadas ou mais: o pódio (os pontos da partida) ganha 🥇 ${rt.podio[0]}, 🥈 ${rt.podio[1]} e 🥉 ${rt.podio[2]} (até ${rt.limiteDia} por dia; precisa de ${rt.minimo} alunos que fizeram ponto). Sozinho ou em turma, os acertos também viram reais no Banco dos Jogos.`),
            lista.length
              ? CE.el('ul', { class: 'pl-rodadas' }, ...lista.map((p) => CE.el('li', {},
                CE.el('small', {}, `Partida das ${hora(p.em)}`),
                ...p.podio.map((x) => CE.el('span', { class: x.id === CE.sessao.usuario.id ? 'eu' : '' },
                  `${MEDALHA[x.lugar - 1]} ${x.avatar} ${x.nome} (${numero(x.pontos)} pts)${x.moedas ? ` +${x.moedas} 💰` : ''}`)))))
              : CE.el('p', { class: 'pl-vazio' }, 'Nenhuma partida em turma valendo moedas terminou hoje.')));
        }
        corpo.replaceChildren(...partes);
      }

      corpo.replaceChildren(CE.el('p', { class: 'pl-vazio' }, 'Carregando o placar…'));
      atualizar();
      const timer = setInterval(atualizar, 5000);
      const parar = CE.ouvir('carteira:ganhou', () => { chave = ''; atualizar(); });
      return { aoFechar() { fechou = true; clearInterval(timer); parar(); return true; } };
    },
  });
})();
