// "Escape Room do Prof. Lúmen": o jogo de mistério da Praça Escola (o prédio do Escape Room 🔐, ao lado da estação).
// As 6 missões são: porta do Laboratório, analisador, servidor, senha do computador, relógio do Observatório e a saída. O jogo roda dentro da janela (app/escape-room/index.html, uma página só, sem rede) e é para uma pessoa só. Aqui ficam
// as regras que não dependem da tela: o gabarito das 6 missões, o custo das dicas, as estrelas e como mostrar o tempo.
// A janela (app/js/apps/escape.js) usa isto para mostrar o resultado; o teste (testes/escape-regras.js) confere o gabarito.
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else { raiz.CE = raiz.CE || {}; raiz.CE.escapeRegras = fabrica(); }
})(typeof self !== 'undefined' ? self : this, function () {
  const CUSTO_DICA = 30; // segundos tirados do relógio por dica (no modo Explorador as dicas são grátis)
  const MODOS = { explorador: { minutos: 25, dicasGratis: true }, detetive: { minutos: 18, dicasGratis: false }, relampago: { minutos: 12, dicasGratis: false } };
  // As respostas, na ordem das missões.
  const RESPOSTAS = {
    cadeado: '5816',                                   // 1: céu (azul 5), folha (verde 8), sol (amarelo 1), maçã (vermelho 6)
    analisador: ['verde', 'roxo', 'laranja'],          // 2: a fórmula do quadro, na ordem
    contas: '16+2+1',                                  // 3: só uma pista decorativa do cartaz do servidor (o jogo não pede essa conta; não vale missão)
    senha: 'PIXEL',                                    // 4: a senha do computador: o gato do professor
    relogio: '3:45',                                   // 5: 15h45 no relógio de ponteiros
  };
  const MISTURAS = { 'azul+vermelho': 'roxo', 'amarelo+azul': 'verde', 'amarelo+vermelho': 'laranja' };
  const norm = (s) => String(s == null ? '' : s).trim().replace(/\s+/g, '').toLowerCase();

  // Mistura duas cores primárias (em qualquer ordem). null = não dá cor nenhuma.
  function misturar(a, b) { return MISTURAS[[norm(a), norm(b)].sort().join('+')] || null; }
  // Confere a resposta de uma etapa. Texto sem diferença de maiúscula ou espaço.
  function conferir(etapa, resposta) {
    const certo = RESPOSTAS[etapa];
    if (certo === undefined) return false;
    if (Array.isArray(certo)) return Array.isArray(resposta) && resposta.length === certo.length && certo.every((c, i) => norm(c) === norm(resposta[i]));
    return norm(certo) === norm(resposta);
  }
  // Estrelas: 3 se sobrou mais de 40% do tempo, 2 se mais de 15%, senão 1. Com 5 dicas ou mais, no máximo 2.
  function estrelas(tempoRestante, tempoTotal, dicas) {
    const frac = tempoTotal > 0 ? tempoRestante / tempoTotal : 0;
    let e = frac > 0.4 ? 3 : frac > 0.15 ? 2 : 1;
    if (dicas >= 5) e = Math.min(e, 2);
    return e;
  }
  const formatarTempo = (seg) => { const s = Math.max(0, Math.round(Number(seg) || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  // Resumo para a janela mostrar depois que o jogo avisa que acabou (msg vem do jogo: nunca confie nos tipos).
  function resumo(msg) {
    if (!msg || msg.tipo !== 'escape:fim') return null;
    if (msg.venceu) {
      const e = Math.min(3, Math.max(1, Math.round(Number(msg.estrelas)) || 1));
      return { venceu: true, estrelas: e, texto: `Escaparam em ${formatarTempo(msg.usado)} com ${'★'.repeat(e)}${msg.novoRecorde ? ' (novo recorde!)' : ''}`.trim() };
    }
    return { venceu: false, estrelas: 0, texto: `O tempo acabou na missão ${Math.max(1, Math.round(Number(msg.missao)) || 1)} de ${Number(msg.fase) === 2 ? 8 : 6}. Tente de novo!` };
  }

  // O pagamento: quanto mais tempo sobrar no relógio ao escapar, mais reais no Banco dos Jogos (R$ 10 x tempo que
  // sobrou / tempo total, no mínimo R$ 1, no máximo R$ 20 por dia). O servidor da sala (src/canais.js) e o modo de
  // teste do navegador (app/js/api.js) usam isto; o jogo em si não mexe com dinheiro.
  const PREMIO_MAXIMO = 1000, PREMIO_MINIMO = 100, LIMITE_DIA = 2000; // em centavos
  const TOTAIS = [720, 1080, 1500, 1200, 1800, 2400]; // Fase 1: Relâmpago 12, Detetive 18, Explorador 25 min; Fase 2: 20, 30 e 40 min (em segundos)
  const reais = (c) => `R$ ${(c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const valor = (restante, total) => Math.max(PREMIO_MINIMO, Math.round((restante / total) * PREMIO_MAXIMO / 10) * 10);
  function criarEscape(relogio, opcoes = {}) {
    return {
      // O jogo avisa que o aluno escapou: { id da partida, segundos que sobraram, segundos totais }.
      venceu(usuario, d = {}) {
        if (!usuario || usuario.papel === 'instrutor') return { ignorado: true };
        const restante = Number(d.restante), total = Number(d.total);
        const id = String(d.id || '').replace(/[^a-z0-9-]/gi, '').slice(0, 40);
        if (!id || !TOTAIS.includes(total) || !(restante > 0) || restante > total) return { ignorado: true };
        const r = opcoes.pagou ? opcoes.pagou(usuario, valor(restante, total), `Escape Room do Prof. Lúmen${Number(d.fase) === 2 ? ' (Fase 2)' : ''}: escapou com ${Math.ceil(restante / 60)} min sobrando`, `escape:${usuario.id}:${id}`, LIMITE_DIA) : null;
        if (!r) return { ignorado: true };
        return r.limite
          ? { limite: true, centavos: 0, texto: `Você chegou ao limite de ${reais(LIMITE_DIA)} por dia no Escape Room.` }
          : { centavos: r.centavos, texto: `Você ganhou ${reais(r.centavos)} no Banco dos Jogos!` };
      },
    };
  }
  return Object.assign(criarEscape, { CUSTO_DICA, MODOS, RESPOSTAS, MISTURAS, PREMIO_MAXIMO, PREMIO_MINIMO, LIMITE_DIA, TOTAIS, valor, reais, misturar, conferir, estrelas, formatarTempo, resumo });
});
