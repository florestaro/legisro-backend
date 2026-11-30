// O placar dos jogos da Praça Escola: quem vence ganha moedas. Cada jogo tem a sua regra:
//  • Agar da Turma e Cobrinha da Turma: rodadas de 5 minutos (a arena conta sozinha); no fim de cada rodada, o pódio
//    (o maior tamanho que cada aluno alcançou na rodada) ganha 🥇 15, 🥈 10 e 🥉 5 moedas. Precisa de 2 alunos na rodada.
//  • Restaurante do Digão: cada ano do jogo que a empresa fecha com lucro (mais dinheiro do que no começo do ano, sem falir) vale 5 moedas (até 3 por dia); e o pódio do
//    dia de cada turma (o melhor saldo ao fechar um ano) ganha 🥇 20, 🥈 10 e 🥉 5, quando o professor premia (ou sozinho,
//    no dia seguinte).
// Cada jogo tem um limite de moedas por aluno por dia, para o jogo não valer mais do que as aulas.
//
// As regras ficam aqui, num lugar só: o computador do instrutor usa no servidor da sala (src/canais.js) e o modo de
// teste no navegador usa em app/js/api.js. O placar só ANOTA os prêmios: quem paga é o computador do aluno
// (app/js/premios.js), com uma chave por prêmio, para nunca pagar duas vezes (o progresso do aluno é gravado por ele).
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else { raiz.CE = raiz.CE || {}; raiz.CE.placarRegras = fabrica(); }
})(typeof self !== 'undefined' ? self : this, function () {
  const REGRAS = {
    agar: { nome: 'Agar da Turma', icone: '🟢', tipo: 'rodada', podio: [15, 10, 5], limiteDia: 45, minimo: 2, rodadaMin: 5,
      pontos: 'o maior tamanho que a bolinha alcançou na rodada' },
    cobrinha: { nome: 'Cobrinha da Turma', icone: '🐍', tipo: 'rodada', podio: [15, 10, 5], limiteDia: 45, minimo: 2, rodadaMin: 5,
      pontos: 'o maior tamanho que a cobrinha alcançou na rodada' },
    digao: { nome: 'Restaurante do Digão', icone: '🍔', tipo: 'dia', podio: [20, 10, 5], limiteDia: 35, minimo: 2,
      ano: 5, anosDia: 3, falencia: -30000, inicial: 50000, pontos: 'o melhor saldo ao fechar um ano com lucro' },
  };
  const DIAS_GUARDADOS = 14, PODIOS_GUARDADOS = 200;
  const dois = (n) => String(n).padStart(2, '0');
  const diaDe = (t) => { const d = new Date(t); return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`; };
  const ehAluno = (u) => !!u && !!u.id && u.papel !== 'instrutor';
  const turmaDe = (u) => String((u && u.turma) || '').trim().slice(0, 40);
  const apelido = (nome) => String(nome || '').trim().split(/\s+/)[0].slice(0, 14) || 'Aluno';
  const lugar = (i) => `${i + 1}º lugar`;

  return function criarPlacar({ ler = () => null, salvar = () => {}, relogio = () => Date.now() } = {}) {
    const vazio = () => ({ v: 1, pendentes: {}, ganhos: {}, podios: [], digao: {}, digaoPodio: {} });
    let dados = null;
    const doc = () => {
      if (!dados) {
        const lido = ler();
        dados = lido && lido.v === 1 ? lido : vazio();
        for (const k of ['pendentes', 'ganhos', 'digao', 'digaoPodio']) dados[k] = dados[k] || {};
        dados.podios = Array.isArray(dados.podios) ? dados.podios : [];
      }
      return dados;
    };
    const gravar = () => {
      const d = doc();
      // guarda só os últimos dias e os últimos pódios
      const dias = Object.keys({ ...d.ganhos, ...d.digao, ...d.digaoPodio }).sort();
      const limite = dias.length > DIAS_GUARDADOS ? dias[dias.length - DIAS_GUARDADOS] : null;
      if (limite) for (const k of ['ganhos', 'digao', 'digaoPodio']) for (const dia of Object.keys(d[k])) if (dia < limite) delete d[k][dia];
      if (d.podios.length > PODIOS_GUARDADOS) d.podios.splice(0, d.podios.length - PODIOS_GUARDADOS);
      try { salvar(d); } catch (erro) { /* sem disco: o placar continua na memória */ }
    };
    const hoje = () => diaDe(relogio());

    // Anota um prêmio (respeitando o limite do jogo por dia). Devolve quanto vai pagar (0 se o limite acabou).
    function anotar(alunoId, jogo, valor, motivo, chave, dia = hoje()) {
      const d = doc();
      const g = ((d.ganhos[dia] = d.ganhos[dia] || {})[alunoId] = d.ganhos[dia][alunoId] || {});
      const pode = Math.max(0, Math.min(valor, REGRAS[jogo].limiteDia - (g[jogo] || 0)));
      if (!pode) return 0;
      g[jogo] = (g[jogo] || 0) + pode;
      (d.pendentes[alunoId] = d.pendentes[alunoId] || []).push({ id: chave, jogo, valor: pode, motivo, chave, em: relogio() });
      return pode;
    }
    function guardarPodio(jogo, turma, chave, podio, dia = hoje()) {
      const reg = { id: chave, jogo, turma, dia, em: relogio(), podio };
      doc().podios.push(reg);
      return reg;
    }

    // ---------- Restaurante do Digão: o pódio de um dia (premiado uma vez por turma) ----------
    function rankingDigao(dia, turma) {
      const lista = Object.values((doc().digao[dia] || {})).filter((r) => r.turma === turma);
      return lista.sort((a, b) => (b.anos > 0) - (a.anos > 0) || (b.melhor ?? -1e12) - (a.melhor ?? -1e12) || b.saldo - a.saldo || a.em - b.em);
    }
    function premiarDiaDigao(dia, turma) {
      const d = doc();
      if ((d.digaoPodio[dia] || {})[turma]) return null;
      const quem = rankingDigao(dia, turma).filter((r) => r.anos > 0);
      if (quem.length < REGRAS.digao.minimo) return null;
      const podio = quem.slice(0, 3).map((r, i) => {
        const chave = `jogo:digao:${dia}:${turma}:podio:${r.id}`;
        const moedas = anotar(r.id, 'digao', REGRAS.digao.podio[i], `Restaurante do Digão: ${lugar(i)} no pódio do dia (saldo ${r.melhor.toLocaleString('pt-BR')})`, chave, dia);
        return { id: r.id, nome: r.nome, avatar: r.avatar, pontos: r.melhor, lugar: i + 1, moedas };
      });
      (d.digaoPodio[dia] = d.digaoPodio[dia] || {})[turma] = true;
      guardarPodio('digao', turma, `jogo:digao:${dia}:${turma}:podio`, podio, dia);
      return podio;
    }
    // Os dias que já passaram e ninguém premiou: o pódio sai sozinho (os alunos recebem quando entrarem de novo).
    function fecharDiasPassados() {
      const d = doc(), h = hoje();
      let mudou = false;
      for (const dia of Object.keys(d.digao)) {
        if (dia >= h) continue;
        const turmas = new Set(Object.values(d.digao[dia]).map((r) => r.turma));
        for (const t of turmas) if (!(d.digaoPodio[dia] || {})[t]) { premiarDiaDigao(dia, t); (d.digaoPodio[dia] = d.digaoPodio[dia] || {})[t] = true; mudou = true; }
      }
      if (mudou) gravar();
    }

    const api = {
      REGRAS,
      hoje,
      // A arena (Agar ou Cobrinha) terminou uma rodada: o pódio (até 3, por ordem) ganha moedas. Devolve quanto cada um ganhou.
      premiarRodada(jogo, turma, chave, podio) {
        if (!REGRAS[jogo] || REGRAS[jogo].tipo !== 'rodada') throw new Error('Jogo desconhecido.');
        const lista = (podio || []).filter((x) => x && x.id).slice(0, 3);
        const valores = lista.map((x, i) => anotar(x.id, jogo, REGRAS[jogo].podio[i], `${REGRAS[jogo].nome}: ${lugar(i)} na rodada (${Math.round(x.pontos)} de tamanho)`, `jogo:${chave}:${x.id}`));
        guardarPodio(jogo, turma, chave, lista.map((x, i) => ({ id: x.id, nome: x.nome, avatar: x.avatar, pontos: Math.round(x.pontos), lugar: i + 1, moedas: valores[i] })));
        gravar();
        return valores;
      },
      // O Restaurante do Digão manda, a cada mês do jogo, o saldo, o ano e o mês (o "mês 12" é o fechamento do ano).
      digao(usuario, d = {}) {
        if (!ehAluno(usuario)) return { ignorado: true };
        fecharDiasPassados();
        const saldo = Math.round(Number(d.saldo)), ano = Math.floor(Number(d.ano)), mes = Math.floor(Number(d.mes));
        if (!Number.isFinite(saldo) || !Number.isFinite(ano) || !Number.isFinite(mes) || ano < 0 || ano > 500 || mes < 0 || mes > 12) throw new Error('Resultado do jogo inválido.');
        const dia = hoje(), dd = doc();
        const tabela = (dd.digao[dia] = dd.digao[dia] || {});
        const r = (tabela[usuario.id] = tabela[usuario.id] || { id: usuario.id, nome: apelido(usuario.nome), avatar: String(usuario.avatar || '🙂').slice(0, 8), turma: turmaDe(usuario), anos: 0, melhor: null, saldo, ano: 0, mes: 0, partida: 1, anosPagos: 0, fechados: [], falencias: 0, em: relogio() });
        // Começou outro jogo? (o tempo voltou: ano menor, ou o mesmo ano com o mês para trás)
        if (ano < r.ano || (ano === r.ano && mes < r.mes && !(r.mes >= 12 && mes === 0))) r.partida++;
        let premio = 0, fechou = false, semLucro = false;
        const chaveAno = `${r.partida}:${ano}`;
        // Vale o ano que fecha com lucro: termina com mais dinheiro do que começou (o 1º ano começa com 50.000) e sem
        // falir. Quem só deixa o jogo correr, sem fazer nada, não ganha.
        if (mes >= 12 && saldo > REGRAS.digao.falencia && !r.fechados.includes(chaveAno)) {
          r.fechados = [...r.fechados, chaveAno].slice(-40);
          const base = r.basePartida === r.partida ? r.base : REGRAS.digao.inicial;
          r.base = saldo; r.basePartida = r.partida;
          if (saldo > base) {
            fechou = true;
            r.anos++;
            r.melhor = r.melhor == null ? saldo : Math.max(r.melhor, saldo);
            if (r.anosPagos < REGRAS.digao.anosDia) {
              premio = anotar(usuario.id, 'digao', REGRAS.digao.ano, `Restaurante do Digão: fechou o ${ano + 1}º ano com lucro`, `jogo:digao:${dia}:${usuario.id}:ano:${chaveAno}`);
              if (premio) r.anosPagos++;
            }
          } else semLucro = true;
        }
        if (d.fim) r.falencias++;
        Object.assign(r, { saldo, ano, mes, em: relogio(), nome: apelido(usuario.nome), turma: turmaDe(usuario) });
        gravar();
        const ranking = rankingDigao(dia, r.turma).filter((x) => x.anos > 0);
        const pos = ranking.findIndex((x) => x.id === usuario.id);
        return { fechou, semLucro, premio, anos: r.anos, melhor: r.melhor, posicao: pos >= 0 ? pos + 1 : null, naTurma: ranking.length };
      },
      // O instrutor premia o pódio de hoje do Restaurante do Digão (uma vez por turma por dia).
      premiarDigao(usuario, { turma } = {}) {
        if (!usuario || usuario.papel !== 'instrutor') throw new Error('Apenas o instrutor pode fazer isso.');
        fecharDiasPassados();
        const t = String(turma || '').trim().slice(0, 40), dia = hoje();
        if ((doc().digaoPodio[dia] || {})[t]) throw new Error('O pódio de hoje desta turma já foi premiado.');
        const podio = premiarDiaDigao(dia, t);
        if (!podio) throw new Error(`Para premiar, pelo menos ${REGRAS.digao.minimo} alunos da turma precisam fechar um ano do jogo hoje.`);
        gravar();
        return api.estado(usuario, { turma: t });
      },
      // Os prêmios que o aluno ainda não recebeu (o computador dele paga e avisa com "recebi").
      pendentes(usuario) {
        if (!ehAluno(usuario)) return [];
        fecharDiasPassados();
        return (doc().pendentes[usuario.id] || []).map((p) => ({ ...p }));
      },
      recebi(usuario, ids) {
        if (!ehAluno(usuario)) return 0;
        const d = doc(), lista = d.pendentes[usuario.id] || [], tirar = new Set(Array.isArray(ids) ? ids : []);
        const fica = lista.filter((p) => !tirar.has(p.id));
        if (fica.length) d.pendentes[usuario.id] = fica; else delete d.pendentes[usuario.id];
        if (fica.length !== lista.length) gravar();
        return lista.length - fica.length;
      },
      // O placar de hoje de uma turma (o aluno vê a dele; o instrutor escolhe).
      estado(usuario, { turma } = {}) {
        if (!usuario || !usuario.id) throw new Error('Entre no sistema primeiro.');
        fecharDiasPassados();
        const instrutor = usuario.papel === 'instrutor';
        const d = doc(), dia = hoje();
        const turmas = [...new Set([...Object.values(d.digao[dia] || {}).map((r) => r.turma), ...d.podios.filter((p) => p.dia === dia).map((p) => p.turma)])].sort();
        const t = instrutor ? (typeof turma === 'string' ? turma.trim().slice(0, 40) : (turmas[0] ?? '')) : turmaDe(usuario);
        const podios = d.podios.filter((p) => p.dia === dia && p.turma === t).slice(-30).reverse().map((p) => ({ jogo: p.jogo, em: p.em, podio: p.podio }));
        const ranking = rankingDigao(dia, t).map((r) => ({ id: r.id, nome: r.nome, avatar: r.avatar, anos: r.anos, melhor: r.melhor, saldo: r.saldo, ano: r.ano, mes: r.mes, eu: r.id === usuario.id }));
        const ganhos = instrutor ? null : (d.ganhos[dia] || {})[usuario.id] || {};
        return {
          dia, turma: t, turmas: instrutor ? turmas : undefined, regras: REGRAS, podios,
          digao: { ranking, premiado: !!(d.digaoPodio[dia] || {})[t], pode: ranking.filter((r) => r.anos > 0).length >= REGRAS.digao.minimo },
          meus: ganhos ? Object.fromEntries(Object.keys(REGRAS).map((j) => [j, { ganhou: ganhos[j] || 0, limite: REGRAS[j].limiteDia }])) : undefined,
        };
      },
      // Para os testes: o documento por dentro.
      _dados: () => doc(),
    };
    return api;
  };
});
