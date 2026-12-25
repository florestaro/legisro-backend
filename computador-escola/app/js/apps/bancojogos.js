// "Banco dos Jogos": o prédio da Praça onde o aluno guarda o que ganha pela proficiência nos jogos. No fim de cada
// rodada do Agar/Cobrinha e de cada ano do Restaurante do Digão, o desempenho vira XP (sobe o nível do aluno naquele
// jogo: Novato, Aprendiz, Craque, Mestre, Lenda) e REAIS guardados aqui (de R$ 0,50 a R$ 200), com bônus pelo nível. O aluno retira o dinheiro. O instrutor vê o nível de cada aluno. Regras em placar-regras.js (banco).
window.CE = window.CE || {};

(function () {
  const hora = (em) => new Date(em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const numero = (n) => Math.round(Number(n) || 0).toLocaleString('pt-BR');
  const reais = (c) => `R$ ${((Number(c) || 0) / 100).toLocaleString('pt-BR', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
  const nomePeca = (v) => (v >= 200 ? `nota de ${reais(v)}` : `moeda de ${v >= 100 ? reais(v) : `${v} centavos`}`);
  const pecas = (l) => (l && l.length ? l.map((x) => `${x.qtd}× ${nomePeca(x.valor)}`).join(' + ') : '');

  CE.registrarApp({
    id: 'bancojogos', nome: 'Banco dos Jogos', icone: '🏆', semIcone: true, largura: 760, altura: 620,
    abrir(corpo) {
      corpo.classList.add('placar-app', 'banco-jogos-app');
      const instrutor = CE.sessao.usuario && CE.sessao.usuario.papel === 'instrutor';
      let estado = null, fechou = false, turma;

      async function atualizar() {
        try { estado = await CE.api.chamar('placar:banco', instrutor ? { turma } : {}); } catch (erro) { corpo.replaceChildren(CE.el('p', { class: 'pl-vazio' }, erro.message || 'Não consegui abrir o banco agora.')); return; }
        if (!fechou) desenhar();
      }
      async function sacar() {
        try {
          const r = await CE.api.chamar('placar:banco-sacar');
          estado = r;
          CE.avisar(`💵 Retirada ${r.comprovante}: ${reais(r.sacou)} (${pecas(r.pecas)}).`);
        } catch (erro) { CE.avisar(erro.message || 'Não deu para sacar agora.'); }
        atualizar();
      }
      const regraFaixas = (E) => CE.el('section', { class: 'pl-bloco', 'data-banco': 'faixas' },
        CE.el('h3', {}, 'Como funciona'),
        CE.el('p', { class: 'pl-regra' }, 'Quando uma rodada do Agar ou da Cobrinha termina, uma partida do Tum-Tum acaba (10 rodadas ou mais) ou você fecha um ano no Restaurante do Digão, o seu desempenho vira XP e dinheiro em reais guardado aqui. Participar já vale; render mais vale mais; e quanto maior o seu nível no jogo, maior o bônus. Cada nível novo dá um prêmio, e Mestre nos três jogos dá R$ 200.'),
        CE.el('table', { class: 'bj-tabela' },
          CE.el('thead', {}, CE.el('tr', {}, ...['Desempenho', 'Agar / Cobrinha (cresceu)', 'Digão (lucro no ano)', 'Tum-Tum (acertos)', 'XP', 'Reais'].map((t) => CE.el('th', {}, t)))),
          CE.el('tbody', {}, ...E.faixas.rodada.map((f, i) => {
            const a = E.faixas.ano[i], q = (E.faixas.quiz || [])[i];
            return CE.el('tr', {}, CE.el('td', {}, f.nome), CE.el('td', {}, `${f.min}× o tamanho inicial`), CE.el('td', {}, i === 0 ? 'fechar o ano' : `R$ ${numero(a.min)}+`), CE.el('td', {}, !q ? '' : i === 0 ? '1 acerto' : q.min === 100 ? 'acertou todas' : `${q.min}%+`), CE.el('td', {}, `+${f.xp}`), CE.el('td', {}, `${reais(f.valor)} (+ bônus)`));
          }))),
        CE.el('p', { class: 'pl-nota' }, `Níveis: ${E.niveis.map((n) => `${n.icone} ${n.nome} (${n.xp} XP, bônus ${reais(n.bonus)}${n.premio ? `, prêmio ${reais(n.premio)}` : ''})`).join(' · ')}.`));

      function desenhar() {
        const E = estado;
        const partes = [CE.el('h2', {}, '🏆 Banco dos Jogos')];
        if (E.instrutor) {
          partes.push(CE.el('label', { class: 'pl-turma' }, 'Turma: ', (() => {
            const sel = CE.el('select', { class: 'campo', 'data-campo': 'turma-banco', onchange: () => { turma = sel.value || undefined; atualizar(); } },
              CE.el('option', { value: '' }, 'Todas'), ...E.turmas.map((t) => CE.el('option', { value: t }, t || 'Sem turma')));
            sel.value = turma || '';
            return sel;
          })()));
          partes.push(E.alunos.length
            ? CE.el('table', { class: 'bj-tabela', 'data-banco': 'alunos' },
              CE.el('thead', {}, CE.el('tr', {}, CE.el('th', {}, 'Aluno'), ...Object.values(E.regras).map((r) => CE.el('th', {}, `${r.icone} nível`)), CE.el('th', {}, 'XP'), CE.el('th', {}, 'Guardado'), CE.el('th', {}, 'Já retirou'))),
              CE.el('tbody', {}, ...E.alunos.map((a) => CE.el('tr', {}, CE.el('td', {}, `${a.avatar} ${a.nome}`),
                ...Object.keys(E.regras).map((j) => CE.el('td', {}, `${E.niveis[a.nivel[j]].icone} ${E.niveis[a.nivel[j]].nome}`)),
                CE.el('td', {}, numero(a.xp)), CE.el('td', {}, reais(a.saldo)), CE.el('td', {}, reais(a.sacado))))))
            : CE.el('p', { class: 'pl-vazio' }, 'Ninguém jogou uma rodada ou fechou um ano ainda.'));
          partes.push(regraFaixas(E));
        } else {
          partes.push(CE.el('section', { class: 'pl-bloco bj-saldo', 'data-banco': 'saldo' },
            CE.el('p', {}, 'Dinheiro guardado no banco'),
            CE.el('strong', { class: 'bj-valor' }, `💵 ${reais(E.saldo)}`),
            CE.el('small', { 'data-banco': 'cedulas' }, E.saldo > 0 ? `Em cédulas e moedas: ${pecas(E.cedulas)}` : ''),
            CE.el('button', { class: 'botao', type: 'button', 'data-acao': 'sacar-banco', disabled: E.saldo <= 0, onclick: sacar }, E.saldo > 0 ? `Retirar ${reais(E.saldo)}` : 'Nada para retirar ainda'),
            CE.el('small', {}, `Total já ganho pela proficiência: ${reais(E.total)}. Já retirado: ${reais(E.sacado)}.`)));
          for (const [j, r] of Object.entries(E.regras)) {
            const x = E.jogos[j], pct = x.ate ? Math.min(100, Math.round(((x.xp - x.de) / (x.ate - x.de)) * 100)) : 100;
            partes.push(CE.el('section', { class: 'pl-bloco', 'data-banco': j },
              CE.el('h3', {}, `${r.icone} ${r.nome}`),
              CE.el('p', { class: 'bj-nivel' }, CE.el('strong', {}, `${x.icone} ${x.nome}`), ` · ${numero(x.xp)} XP · bônus ${reais(x.bonus)} por sessão`),
              CE.el('div', { class: 'bj-barra', title: x.proximo ? `Faltam ${x.faltam} XP para ${x.proximo}` : 'Nível máximo!' }, CE.el('i', { style: `width:${pct}%` })),
              CE.el('small', {}, x.proximo ? `Faltam ${x.faltam} XP para ${x.proximo}.` : 'Você chegou ao nível máximo!'),
              CE.el('small', {}, ` Hoje: ${reais(x.hoje)} de ${reais(x.limite)} por sessões.`)));
          }
          partes.push(regraFaixas(E));
          partes.push(CE.el('section', { class: 'pl-bloco', 'data-banco': 'extrato' },
            CE.el('h3', {}, 'Extrato'),
            E.extrato.length
              ? CE.el('ul', { class: 'pl-rodadas' }, ...E.extrato.map((e) => CE.el('li', {}, CE.el('small', {}, hora(e.em)), CE.el('span', {}, e.motivo), CE.el('strong', {}, `${e.centavos > 0 ? '+' : ''}${reais(e.centavos)}`), e.subiu ? CE.el('span', { class: 'pl-ok' }, `⬆️ Subiu para ${e.subiu}!`) : null)))
              : CE.el('p', { class: 'pl-vazio' }, 'Ainda não tem nada por aqui. Jogue uma rodada do Agar, da Cobrinha, uma partida do Tum-Tum ou feche um ano no Restaurante do Digão.')));
        }
        corpo.replaceChildren(...partes);
      }
      corpo.replaceChildren(CE.el('p', { class: 'pl-vazio' }, 'Abrindo o banco…'));
      atualizar();
      const timer = setInterval(atualizar, 6000);
      return { aoFechar() { fechou = true; clearInterval(timer); return true; } };
    },
  });
})();
