// "Banco dos Jogos": o prédio da Praça onde o aluno guarda o que ganha pela proficiência nos jogos. No fim de cada
// rodada do Agar/Cobrinha e de cada ano do Restaurante do Digão, o desempenho vira XP (sobe o nível do aluno naquele
// jogo: Novato, Aprendiz, Craque, Mestre, Lenda) e moedas guardadas aqui, com bônus pelo nível. O aluno saca as moedas
// para a carteira (💰). O instrutor vê o nível de cada aluno. Regras em placar-regras.js (banco).
window.CE = window.CE || {};

(function () {
  const hora = (em) => new Date(em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const numero = (n) => Math.round(Number(n) || 0).toLocaleString('pt-BR');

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
          await CE.premios.buscar(); // paga na hora na carteira
          CE.avisar(`🏆 Você sacou ${r.sacou} moedas do Banco dos Jogos!`);
        } catch (erro) { CE.avisar(erro.message || 'Não deu para sacar agora.'); }
        atualizar();
      }
      const regraFaixas = (E) => CE.el('section', { class: 'pl-bloco', 'data-banco': 'faixas' },
        CE.el('h3', {}, 'Como funciona'),
        CE.el('p', { class: 'pl-regra' }, 'Quando uma rodada do Agar ou da Cobrinha termina (ou você fecha um ano no Restaurante do Digão), o seu desempenho vira XP e moedas guardadas aqui. Quanto maior o seu nível no jogo, maior o bônus.'),
        CE.el('table', { class: 'bj-tabela' },
          CE.el('thead', {}, CE.el('tr', {}, ...['Desempenho', 'Agar / Cobrinha (cresceu)', 'Digão (lucro no ano)', 'XP', 'Moedas'].map((t) => CE.el('th', {}, t)))),
          CE.el('tbody', {}, ...E.faixas.rodada.map((f, i) => {
            const a = E.faixas.ano[i];
            return CE.el('tr', {}, CE.el('td', {}, f.nome), CE.el('td', {}, `${f.min}× o tamanho inicial`), CE.el('td', {}, i === 0 ? 'fechar o ano' : `R$ ${numero(a.min)}+`), CE.el('td', {}, `+${f.xp}`), CE.el('td', {}, f.moedas ? `${f.moedas} (+ bônus)` : '—'));
          }))),
        CE.el('p', { class: 'pl-nota' }, `Níveis: ${E.niveis.map((n) => `${n.icone} ${n.nome} (${n.xp} XP, bônus +${n.bonus})`).join(' · ')}.`));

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
              CE.el('thead', {}, CE.el('tr', {}, CE.el('th', {}, 'Aluno'), ...Object.values(E.regras).map((r) => CE.el('th', {}, `${r.icone} nível`)), CE.el('th', {}, 'XP'), CE.el('th', {}, 'Guardado'))),
              CE.el('tbody', {}, ...E.alunos.map((a) => CE.el('tr', {}, CE.el('td', {}, `${a.avatar} ${a.nome}`),
                ...Object.keys(E.regras).map((j) => CE.el('td', {}, `${E.niveis[a.nivel[j]].icone} ${E.niveis[a.nivel[j]].nome}`)),
                CE.el('td', {}, numero(a.xp)), CE.el('td', {}, `${numero(a.saldo)} 💰`)))))
            : CE.el('p', { class: 'pl-vazio' }, 'Ninguém jogou uma rodada ou fechou um ano ainda.'));
          partes.push(regraFaixas(E));
        } else {
          partes.push(CE.el('section', { class: 'pl-bloco bj-saldo', 'data-banco': 'saldo' },
            CE.el('p', {}, 'Moedas guardadas no banco'),
            CE.el('strong', { class: 'bj-valor' }, `${numero(E.saldo)} 💰`),
            CE.el('button', { class: 'botao', type: 'button', 'data-acao': 'sacar-banco', disabled: E.saldo <= 0, onclick: sacar }, E.saldo > 0 ? `Sacar ${numero(E.saldo)} moedas para a carteira` : 'Nada para sacar ainda'),
            CE.el('small', {}, `Total já ganho pela proficiência: ${numero(E.total)} moedas.`)));
          for (const [j, r] of Object.entries(E.regras)) {
            const x = E.jogos[j], pct = x.ate ? Math.min(100, Math.round(((x.xp - x.de) / (x.ate - x.de)) * 100)) : 100;
            partes.push(CE.el('section', { class: 'pl-bloco', 'data-banco': j },
              CE.el('h3', {}, `${r.icone} ${r.nome}`),
              CE.el('p', { class: 'bj-nivel' }, CE.el('strong', {}, `${x.icone} ${x.nome}`), ` · ${numero(x.xp)} XP · bônus +${x.bonus} por sessão`),
              CE.el('div', { class: 'bj-barra', title: x.proximo ? `Faltam ${x.faltam} XP para ${x.proximo}` : 'Nível máximo!' }, CE.el('i', { style: `width:${pct}%` })),
              CE.el('small', {}, x.proximo ? `Faltam ${x.faltam} XP para ${x.proximo}.` : 'Você chegou ao nível máximo!'),
              CE.el('small', {}, ` Hoje: ${x.hoje} de ${x.limite} moedas de proficiência.`)));
          }
          partes.push(regraFaixas(E));
          partes.push(CE.el('section', { class: 'pl-bloco', 'data-banco': 'extrato' },
            CE.el('h3', {}, 'Extrato'),
            E.extrato.length
              ? CE.el('ul', { class: 'pl-rodadas' }, ...E.extrato.map((e) => CE.el('li', {}, CE.el('small', {}, hora(e.em)), CE.el('span', {}, e.motivo), CE.el('strong', {}, `${e.moedas > 0 ? '+' : ''}${e.moedas} 💰`), e.subiu ? CE.el('span', { class: 'pl-ok' }, `⬆️ Subiu para ${e.subiu}!`) : null)))
              : CE.el('p', { class: 'pl-vazio' }, 'Ainda não tem nada por aqui. Jogue uma rodada do Agar, da Cobrinha ou feche um ano no Restaurante do Digão.')));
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
