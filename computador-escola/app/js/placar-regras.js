// O placar dos jogos da Praça Escola: quem vence ganha moedas. Cada jogo tem a sua regra:
//  • Agar da Turma e Cobrinha da Turma: rodadas de 5 minutos (a arena conta sozinha); no fim de cada rodada, o pódio
//    (o maior tamanho que cada aluno alcançou na rodada) ganha 🥇 15, 🥈 10 e 🥉 5 moedas. Precisa de 2 alunos na rodada.
//  • Restaurante do Digão: cada ano do jogo que a empresa fecha com lucro (mais dinheiro do que no começo do ano, sem falir) vale 5 moedas (até 3 por dia); e o pódio do
//    dia de cada turma (o melhor saldo ao fechar um ano) ganha 🥇 20, 🥈 10 e 🥉 5, quando o professor premia (ou sozinho,
//    no dia seguinte).
//  • Tum-Tum (o quiz do coração): cada partida de 10 rodadas ou mais conta. Em turma (sala com código), o pódio da partida
//    (os pontos do jogo) ganha 🥇 15, 🥈 10 e 🥉 5 moedas, se pelo menos 2 alunos fizeram ponto. Sozinho ou em turma, a
//    porcentagem de acertos vira XP e reais no Banco dos Jogos, como as rodadas do Agar e da Cobrinha.
// Banco dos Jogos: além do pódio, todo aluno que joga recebe XP e moedas pelo desempenho da sessão (níveis por jogo).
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
    tumtum: { nome: 'Tum-Tum', icone: '💓', tipo: 'partida', podio: [15, 10, 5], limiteDia: 45, minimo: 2, rodadasMin: 10,
      pontos: 'os pontos da partida em turma (acertos e rapidez)' },
  };
  // ---------- Banco dos Jogos: a proficiência de cada aluno em cada jogo, paga em REAIS ----------
  // Os valores ficam em centavos (inteiros) e seguem as cédulas e moedas que a gente conhece: R$ 0,50, 1, 2, 5, 10, 20,
  // 50, 100 e 200. No fim de cada sessão (rodada do Agar/Cobrinha, ano do Restaurante do Digão) o desempenho cai numa faixa
  // que dá XP (sobe o nível do aluno no jogo) e reais guardados no Banco dos Jogos. Participar já vale R$ 0,50 (esforço);
  // render mais vale mais (mérito); cada nível dá um bônus por sessão e um prêmio único ao ser alcançado; e quem chega a
  // Mestre nos três jogos ganha R$ 200 (lucro de quem se dedica). Cada jogo tem um limite diário de reais por sessão.
  const NIVEIS = [
    { n: 0, nome: 'Novato', icone: '🌱', xp: 0, bonus: 0, premio: 0 },
    { n: 1, nome: 'Aprendiz', icone: '🌿', xp: 40, bonus: 50, premio: 1000 },
    { n: 2, nome: 'Craque', icone: '⭐', xp: 120, bonus: 100, premio: 2000 },
    { n: 3, nome: 'Mestre', icone: '🏅', xp: 300, bonus: 200, premio: 5000 },
    { n: 4, nome: 'Lenda', icone: '👑', xp: 600, bonus: 500, premio: 10000 },
  ];
  const BONUS_TRES_JOGOS = { nivel: 3, valor: 20000, nome: 'Mestre dos três jogos', jogos: ['agar', 'cobrinha', 'digao'] };
  const MASSA_INICIAL = 20;
  // Faixas de desempenho da sessão. Agar e Cobrinha: quantas vezes a bolinha/cobrinha cresceu (tamanho final ÷ 20);
  // Digão: o lucro do ano em reais (saldo ao fechar − saldo do começo do ano). "valor" em centavos.
  const FAIXAS = {
    rodada: [
      { nome: 'Participou', min: 1, xp: 1, valor: 50 }, { nome: 'Bom', min: 2, xp: 3, valor: 200 }, { nome: 'Ótimo', min: 4, xp: 6, valor: 500 },
      { nome: 'Excelente', min: 8, xp: 10, valor: 1000 }, { nome: 'Fera', min: 15, xp: 15, valor: 2000 },
    ],
    ano: [
      { nome: 'Fechou o ano', min: -Infinity, xp: 1, valor: 50 }, { nome: 'Bom', min: 1, xp: 3, valor: 200 }, { nome: 'Ótimo', min: 10000, xp: 6, valor: 500 },
      { nome: 'Excelente', min: 30000, xp: 10, valor: 1000 }, { nome: 'Fera', min: 80000, xp: 15, valor: 2000 },
    ],
    // Tum-Tum: a porcentagem de acertos da partida (precisa acertar pelo menos uma).
    quiz: [
      { nome: 'Participou', min: 1, xp: 1, valor: 50 }, { nome: 'Bom', min: 40, xp: 3, valor: 200 }, { nome: 'Ótimo', min: 60, xp: 6, valor: 500 },
      { nome: 'Excelente', min: 80, xp: 10, valor: 1000 }, { nome: 'Fera', min: 100, xp: 15, valor: 2000 },
    ],
  };
  for (const j of Object.keys(REGRAS)) REGRAS[j].limiteProf = 3000; // centavos por aluno por dia em cada jogo (R$ 30), fora os prêmios de nível
  const nivelDeXp = (xp) => NIVEIS.reduce((a, n) => (xp >= n.xp ? n : a), NIVEIS[0]);
  const faixaDe = (tipo, valor) => FAIXAS[tipo].reduce((a, f) => (valor >= f.min ? f : a), null);
  // Quantas cédulas e moedas formam o valor (em centavos): "1× R$ 20 + 1× R$ 5 + 1× R$ 0,50".
  const PECAS = [20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50];
  const reais = (c) => `R$ ${(c / 100).toLocaleString('pt-BR', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
  const cedulas = (c) => { const out = []; let r = Math.max(0, Math.round(c)); for (const v of PECAS) { const q = Math.floor(r / v); if (q) { out.push({ valor: v, qtd: q, tipo: v >= 200 ? 'cedula' : 'moeda' }); r -= q * v; } } return out; };
  const EXTRATO_BANCO = 40, CHAVES_BANCO = 300;
  const DIAS_GUARDADOS = 14, PODIOS_GUARDADOS = 200;
  const dois = (n) => String(n).padStart(2, '0');
  const diaDe = (t) => { const d = new Date(t); return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`; };
  const ehAluno = (u) => !!u && !!u.id && u.papel !== 'instrutor';
  const turmaDe = (u) => String((u && u.turma) || '').trim().slice(0, 40);
  const apelido = (nome) => String(nome || '').trim().split(/\s+/)[0].slice(0, 14) || 'Aluno';
  const lugar = (i) => `${i + 1}º lugar`;

  return function criarPlacar({ ler = () => null, salvar = () => {}, relogio = () => Date.now() } = {}) {
    const vazio = () => ({ v: 1, pendentes: {}, ganhos: {}, podios: [], digao: {}, digaoPodio: {}, banco: {} });
    let dados = null;
    const doc = () => {
      if (!dados) {
        const lido = ler();
        dados = lido && lido.v === 1 ? lido : vazio();
        for (const k of ['pendentes', 'ganhos', 'digao', 'digaoPodio', 'banco']) dados[k] = dados[k] || {};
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

    // ---------- Banco dos Jogos: a conta de cada aluno (XP por jogo, moedas guardadas, extrato) ----------
    function conta(alunoId, quem) {
      const b = doc().banco;
      const c = (b[alunoId] = b[alunoId] || { xp: {}, saldo: 0, total: 0, saques: 0, chaves: [], extrato: [] });
      if (quem) { c.nome = apelido(quem.nome); c.avatar = String(quem.avatar || '🙂').slice(0, 8); if (quem.turma !== undefined) c.turma = turmaDe(quem); }
      return c;
    }
    // Deposita a recompensa de uma sessão (uma vez por chave): sobe o XP do jogo e guarda as moedas (com o bônus do
    // nível e respeitando o limite diário do jogo). Devolve o resultado, ou null se a sessão já tinha sido paga.
    function depositar(quem, jogo, tipo, valor, motivo, chave) {
      const c = conta(quem.id, quem);
      if (c.chaves.includes(chave)) return null;
      const f = faixaDe(tipo, valor);
      if (!f) return null;
      const antes = nivelDeXp(c.xp[jogo] || 0);
      c.xp[jogo] = (c.xp[jogo] || 0) + f.xp;
      const depois = nivelDeXp(c.xp[jogo]);
      // o bônus é o do nível que o aluno tinha ao começar a sessão
      const bruto = f.valor + antes.bonus;
      const g = ((doc().ganhos[hoje()] = doc().ganhos[hoje()] || {})[quem.id] = doc().ganhos[hoje()][quem.id] || {});
      const centavos = Math.max(0, Math.min(bruto, REGRAS[jogo].limiteProf - (g['prof-' + jogo] || 0)));
      g['prof-' + jogo] = (g['prof-' + jogo] || 0) + centavos;
      c.chaves = [...c.chaves, chave].slice(-CHAVES_BANCO);
      const lanca = (valor, texto, extra = {}) => { c.saldo += valor; c.total += valor; c.extrato = [{ em: relogio(), jogo, motivo: texto, centavos: valor, ...extra }, ...c.extrato].slice(0, EXTRATO_BANCO); };
      lanca(centavos, `${REGRAS[jogo].nome}: ${motivo} (${f.nome}, +${f.xp} XP${antes.bonus ? `, bônus do nível ${reais(antes.bonus)}` : ''})`, { xp: f.xp });
      // subiu de nível: prêmio único por nível alcançado (fora do limite diário)
      let premios = 0;
      for (let n = antes.n + 1; n <= depois.n; n++) { premios += NIVEIS[n].premio; lanca(NIVEIS[n].premio, `${REGRAS[jogo].nome}: subiu para ${NIVEIS[n].nome}!`, { subiu: NIVEIS[n].nome }); }
      // Mestre nos três jogos: prêmio único
      let tres = 0;
      if (depois.n > antes.n && !(c.marcos || []).includes('tres') && BONUS_TRES_JOGOS.jogos.every((j) => nivelDeXp(c.xp[j] || 0).n >= BONUS_TRES_JOGOS.nivel)) {
        c.marcos = [...(c.marcos || []), 'tres']; tres = BONUS_TRES_JOGOS.valor;
        lanca(tres, `${BONUS_TRES_JOGOS.nome}: nível ${NIVEIS[BONUS_TRES_JOGOS.nivel].nome} em todos os jogos!`, { subiu: BONUS_TRES_JOGOS.nome });
      }
      return { id: quem.id, jogo, faixa: f.nome, xp: f.xp, centavos, bonus: centavos ? antes.bonus : 0, nivel: depois.n, subiu: depois.n > antes.n, premioNivel: premios, premioTres: tres };
    }
    // Credita reais no banco por um motivo fora dos jogos (ex.: contratação no RH). Uma vez por chave.
    function creditar(quem, centavos, motivo, chave) {
      const c = conta(quem.id, quem);
      if (c.chaves.includes(chave) || !(centavos > 0)) return null;
      c.chaves = [...c.chaves, chave].slice(-CHAVES_BANCO);
      c.saldo += centavos; c.total += centavos;
      c.extrato = [{ em: relogio(), jogo: 'rh', motivo, centavos }, ...c.extrato].slice(0, EXTRATO_BANCO);
      gravar();
      return { centavos };
    }
    // Paga em reais um jogo que não tem nível (ex.: o Escape Room), com limite por dia e uma vez por chave.
    function pagarJogo(quem, centavos, motivo, chave, limiteDia, jogo = 'escape') {
      const c = conta(quem.id, quem);
      if (c.chaves.includes(chave) || !(centavos > 0)) return null;
      const g = ((doc().ganhos[hoje()] = doc().ganhos[hoje()] || {})[quem.id] = doc().ganhos[hoje()][quem.id] || {});
      const pode = Math.max(0, Math.min(centavos, (limiteDia || centavos) - (g[jogo] || 0)));
      c.chaves = [...c.chaves, chave].slice(-CHAVES_BANCO);
      if (!pode) { gravar(); return { centavos: 0, limite: true }; }
      g[jogo] = (g[jogo] || 0) + pode;
      c.saldo += pode; c.total += pode;
      c.extrato = [{ em: relogio(), jogo, motivo, centavos: pode }, ...c.extrato].slice(0, EXTRATO_BANCO);
      gravar();
      return { centavos: pode };
    }
    function resumoConta(c, alunoId) {
      const jogos = Object.fromEntries(Object.keys(REGRAS).map((j) => {
        const xp = c.xp[j] || 0, n = nivelDeXp(xp), prox = NIVEIS[n.n + 1] || null;
        const g = (doc().ganhos[hoje()] || {})[alunoId] || {};
        return [j, { xp, nivel: n.n, nome: n.nome, icone: n.icone, bonus: n.bonus, proximo: prox ? prox.nome : null, faltam: prox ? prox.xp - xp : 0, de: n.xp, ate: prox ? prox.xp : null, hoje: g['prof-' + j] || 0, limite: REGRAS[j].limiteProf, bonusFmt: reais(n.bonus) }];
      }));
      return { saldo: c.saldo, total: c.total, saques: c.saques, sacado: c.sacado || 0, cedulas: cedulas(c.saldo), marcos: c.marcos || [], jogos, extrato: c.extrato.map((e) => ({ ...e })) };
    }

    const api = {
      REGRAS, NIVEIS, FAIXAS, BONUS_TRES_JOGOS, cedulas, reais,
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

      // Fim de uma rodada do Agar/Cobrinha: TODOS os alunos que jogaram (não só o pódio) recebem pela proficiência.
      proficienciaRodada(jogo, turma, chave, lista) {
        if (!REGRAS[jogo] || REGRAS[jogo].tipo !== 'rodada') throw new Error('Jogo desconhecido.');
        const out = [];
        for (const x of (lista || []).slice(0, 60)) {
          if (!x || !x.id) continue;
          const quem = { id: x.id, nome: x.nome, avatar: x.avatar, turma, papel: 'aluno' };
          const vezes = Math.floor((Number(x.pontos) || 0) / MASSA_INICIAL);
          if (vezes < 1) continue;
          const r = depositar(quem, jogo, 'rodada', vezes, `rodada com tamanho ${Math.round(x.pontos)}`, `prof:${chave}:${x.id}`);
          if (r) out.push(r);
        }
        if (out.length) gravar();
        return out;
      },
      // Fim de uma partida do Tum-Tum (app/tumtum/sala-regras.js). Devolve, por aluno, o texto do que ganhou.
      premiarTumtum({ chave, sozinho, rodadas, turma, jogadores } = {}) {
        const R = REGRAS.tumtum, out = {};
        const alunos = (jogadores || []).filter((x) => x && x.id && x.papel !== 'instrutor').slice(0, 60);
        if (!chave || !(rodadas >= R.rodadasMin)) {
          for (const x of alunos) out[x.id] = `Partidas de ${R.rodadasMin} rodadas ou mais valem moedas.`;
          return out;
        }
        const t = String(turma || '').trim().slice(0, 40);
        const textos = {};
        const juntar = (id, txt) => { (textos[id] = textos[id] || []).push(txt); };
        // o pódio (só em turma, com pelo menos 2 alunos que fizeram ponto)
        const comPonto = alunos.filter((x) => x.pontos > 0);
        if (!sozinho && comPonto.length >= R.minimo) {
          const lista = comPonto.slice(0, 3);
          const valores = lista.map((x, i) => anotar(x.id, 'tumtum', R.podio[i], `${R.nome}: ${lugar(i)} na partida (${Math.round(x.pontos)} pontos)`, `jogo:${chave}:${x.id}`));
          guardarPodio('tumtum', t, chave, lista.map((x, i) => ({ id: x.id, nome: apelido(x.nome), avatar: x.avatar, pontos: Math.round(x.pontos), lugar: i + 1, moedas: valores[i] })));
          lista.forEach((x, i) => juntar(x.id, valores[i] ? `${['🥇', '🥈', '🥉'][i]} ${lugar(i)}: +${valores[i]} moedas` : `${['🥇', '🥈', '🥉'][i]} ${lugar(i)} (limite de moedas do dia já alcançado)`));
        }
        // a proficiência (todos os alunos que acertaram pelo menos uma)
        for (const x of alunos) {
          const pct = Math.round(((Number(x.certas) || 0) / rodadas) * 100);
          const r = depositar({ id: x.id, nome: x.nome, avatar: x.avatar, turma: x.turma, papel: 'aluno' }, 'tumtum', 'quiz', pct,
            `partida com ${x.certas} de ${rodadas} certas (${pct}%)`, `prof:${chave}:${x.id}`);
          if (r) juntar(x.id, `Banco dos Jogos: ${r.faixa}, +${r.xp} XP, +${reais(r.centavos + r.premioNivel + r.premioTres)}${r.subiu ? ' (subiu de nível!)' : ''}`);
        }
        gravar();
        for (const [id, lista] of Object.entries(textos)) out[id] = lista.join(' · ');
        return out;
      },
      bancoCreditar: creditar,
      bancoPagarJogo: pagarJogo,
      // A conta do aluno no Banco dos Jogos (o instrutor vê a turma toda, com o nível de cada um).
      banco(usuario, { turma } = {}) {
        if (!usuario || !usuario.id) throw new Error('Entre no sistema primeiro.');
        const base = { niveis: NIVEIS, faixas: FAIXAS, regras: Object.fromEntries(Object.entries(REGRAS).map(([j, r]) => [j, { nome: r.nome, icone: r.icone, tipo: r.tipo, limite: r.limiteProf }])) };
        if (usuario.papel === 'instrutor') {
          const t = typeof turma === 'string' ? turma.trim().slice(0, 40) : null;
          const alunos = Object.entries(doc().banco).filter(([, c]) => t == null || c.turma === t)
            .map(([id, c]) => ({ id, nome: c.nome, avatar: c.avatar, turma: c.turma, saldo: c.saldo, total: c.total, sacado: c.sacado || 0, nivel: Object.fromEntries(Object.keys(REGRAS).map((j) => [j, nivelDeXp(c.xp[j] || 0).n])), xp: Object.values(c.xp).reduce((a, b) => a + b, 0) }))
            .sort((a, b) => b.xp - a.xp);
          return { ...base, instrutor: true, turmas: [...new Set(Object.values(doc().banco).map((c) => c.turma))].sort(), alunos };
        }
        return { ...base, ...resumoConta(conta(usuario.id), usuario.id) };
      },
      // O aluno retira o que tem no banco: fica registrado (comprovante numerado) e o saldo zera. O valor é a conta dele em
      // reais no jogo; a entrega de qualquer valor real é combinada pela instrutora (o painel dela mostra quanto cada um retirou).
      bancoSacar(usuario) {
        if (!ehAluno(usuario)) throw new Error('Só os alunos têm conta no Banco dos Jogos.');
        const c = conta(usuario.id);
        if (c.saldo <= 0) throw new Error('Você ainda não tem dinheiro guardado no Banco dos Jogos. Jogue uma rodada!');
        const valor = c.saldo, pecas = cedulas(valor);
        c.saques++; c.sacado = (c.sacado || 0) + valor; c.saldo = 0;
        const comprovante = `BJ-${String(c.saques).padStart(4, '0')}`;
        c.extrato = [{ em: relogio(), jogo: 'banco', motivo: `Retirada ${comprovante}`, centavos: -valor }, ...c.extrato].slice(0, EXTRATO_BANCO);
        gravar();
        return { sacou: valor, comprovante, pecas, ...api.banco(usuario) };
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
        let premio = 0, fechou = false, semLucro = false, profAno = null;
        const chaveAno = `${r.partida}:${ano}`;
        // Vale o ano que fecha com lucro: termina com mais dinheiro do que começou (o 1º ano começa com 50.000) e sem
        // falir. Quem só deixa o jogo correr, sem fazer nada, não ganha.
        if (mes >= 12 && saldo > REGRAS.digao.falencia && !r.fechados.includes(chaveAno)) {
          r.fechados = [...r.fechados, chaveAno].slice(-40);
          const base = r.basePartida === r.partida ? r.base : REGRAS.digao.inicial;
          r.base = saldo; r.basePartida = r.partida;
          profAno = depositar({ id: usuario.id, nome: usuario.nome, avatar: usuario.avatar, turma: turmaDe(usuario) }, 'digao', 'ano', saldo - base, `fechou o ${ano + 1}º ano (${saldo >= base ? '+' : '−'}R$ ${Math.abs(saldo - base).toLocaleString('pt-BR')})`, `prof:digao:${usuario.id}:${chaveAno}`);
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
        return { fechou, semLucro, premio, proficiencia: profAno, anos: r.anos, melhor: r.melhor, posicao: pos >= 0 ? pos + 1 : null, naTurma: ranking.length };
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
