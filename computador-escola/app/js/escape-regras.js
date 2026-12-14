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
    return { venceu: false, estrelas: 0, texto: `O tempo acabou na missão ${Math.max(1, Math.round(Number(msg.missao)) || 1)} de 6. Tente de novo!` };
  }
  return { CUSTO_DICA, MODOS, RESPOSTAS, MISTURAS, misturar, conferir, estrelas, formatarTempo, resumo };
});
