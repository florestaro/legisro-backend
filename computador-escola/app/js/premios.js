// As moedas dos jogos da turma (Agar, Cobrinha, Restaurante do Digão e Tum-Tum). Quem anota os prêmios é o computador do
// instrutor (placar-regras.js); o computador do aluno busca o que tem para receber, paga na carteira dele (cada
// prêmio tem a sua chave, então nunca paga duas vezes) e avisa que recebeu. Busca ao entrar, a cada 20 segundos e
// logo que um jogo diz que o aluno ganhou.
window.CE = window.CE || {};

(function () {
  const ICONE = { agar: '🟢', cobrinha: '🐍', digao: '🍔', tumtum: '💓' };
  let timer = null, buscando = null;
  const ehAluno = () => !!(CE.sessao && CE.sessao.usuario && CE.sessao.usuario.papel !== 'instrutor');

  async function buscar() {
    if (!ehAluno() || !CE.carteira) return 0;
    if (buscando) return buscando;
    buscando = (async () => {
      let total = 0;
      try {
        const lista = await CE.api.chamar('placar:pendentes');
        if (!Array.isArray(lista) || !lista.length) return 0;
        const feitos = [];
        for (const p of lista) {
          const pago = await CE.carteira.ganhar('jogo-' + p.jogo, p.motivo, p.chave, p.valor);
          total += pago;
          feitos.push(p.id); // pago agora ou já pago antes (a chave já estava na carteira): pode tirar da fila
          if (pago) CE.avisar(`${ICONE[p.jogo] || '🏆'} ${p.motivo}: +${pago} moedas!`);
        }
        await CE.api.chamar('placar:recebi', feitos).catch(() => {});
      } catch (erro) { /* sem conexão agora: tenta de novo daqui a pouco */ }
      return total;
    })();
    try { return await buscando; } finally { buscando = null; }
  }

  // Avisa quando o Banco dos Jogos guardou dinheiro novo (em reais) (ao fim de uma rodada ou de um ano do Digão).
  let totalVisto = null;
  async function avisarBanco() {
    if (!ehAluno()) return;
    try {
      const b = await CE.api.chamar('placar:banco');
      if (!b || typeof b.total !== 'number') return;
      if (totalVisto != null && b.total > totalVisto) CE.avisar(`🏆 Banco dos Jogos: +R$ ${((b.total - totalVisto) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} guardados pelo seu desempenho!`);
      totalVisto = b.total;
    } catch (erro) { /* sem conexão agora */ }
  }

  CE.premios = {
    buscar, avisarBanco,
    carregar() {
      clearInterval(timer); timer = null;
      if (!ehAluno()) return;
      totalVisto = null;
      const volta = () => { buscar(); avisarBanco(); };
      volta();
      timer = setInterval(volta, 20000);
    },
    parar() { clearInterval(timer); timer = null; },
  };
})();
