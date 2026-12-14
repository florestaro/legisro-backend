// Escape Room da Praça Escola: "O Laboratório do Prof. Lúmen" (app/jogos/escape-lumen/index.html, o jogo exatamente como foi
// gerado). O jogo em si não mexe com dinheiro; aqui fica só a regra do pagamento: quanto mais tempo sobrar no relógio ao
// escapar, mais reais o aluno ganha no Banco dos Jogos. O servidor da sala (src/canais.js) e o modo de teste do navegador
// (app/js/api.js) usam este arquivo.
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else { raiz.CE = raiz.CE || {}; raiz.CE.escapeRegras = fabrica(); }
})(typeof self !== 'undefined' ? self : this, function () {
  const PREMIO_MAXIMO = 1000;   // R$ 10,00 se escapar sem gastar tempo (centavos); sobrando metade do relógio, R$ 5,00
  const PREMIO_MINIMO = 100;    // quem escapa no último segundo ainda ganha R$ 1,00
  const LIMITE_DIA = 2000;      // no máximo R$ 20,00 por dia no Escape Room
  const TOTAIS = [720, 1080, 1500]; // as três dificuldades do jogo, em segundos: Relâmpago 12, Detetive 18, Explorador 25 min
  const reais = (c) => `R$ ${(c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  function valor(restante, total) {
    return Math.max(PREMIO_MINIMO, Math.round((restante / total) * PREMIO_MAXIMO / 10) * 10);
  }

  return function criarEscape(relogio, opcoes = {}) {
    return {
      PREMIO_MAXIMO, PREMIO_MINIMO, LIMITE_DIA, TOTAIS, valor,
      // O jogo avisa que o aluno escapou: {id da partida, segundos que sobraram, segundos totais}.
      venceu(usuario, d = {}) {
        if (!usuario || usuario.papel === 'instrutor') return { ignorado: true };
        const restante = Number(d.restante), total = Number(d.total);
        const id = String(d.id || '').replace(/[^a-z0-9-]/gi, '').slice(0, 40);
        if (!id || !TOTAIS.includes(total) || !(restante > 0) || restante > total) return { ignorado: true };
        const centavos = valor(restante, total);
        const r = opcoes.pagou ? opcoes.pagou(usuario, centavos, `Escape Room do Prof. Lúmen: escapou com ${Math.ceil(restante / 60)} min sobrando`, `escape:${usuario.id}:${id}`, LIMITE_DIA) : null;
        if (!r) return { ignorado: true };
        return r.limite ? { limite: true, centavos: 0, texto: `Você chegou ao limite de ${reais(LIMITE_DIA)} por dia no Escape Room.` } : { centavos: r.centavos, texto: `Você ganhou ${reais(r.centavos)} no Banco dos Jogos!` };
      },
    };
  };
});
