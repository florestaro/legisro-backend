// Os modos de jogo: como sortear cada rodada e quanto vale a resposta. Sem tela e sem rede.
// Tudo em BPM (batimentos por minuto). nota() devolve de 0 (errou) a 1 (perfeito).
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else { raiz.CE = raiz.CE || {}; raiz.CE.tumtumModos = fabrica(); }
})(typeof self !== 'undefined' ? self : this, function () {
  const MODOS = {
    classico: { rotulo: 'Quantos BPM?', segundos: 10, pergunta: 'Quantos batimentos por minuto?' },
    duelo: { rotulo: 'Duelo', segundos: 10, pergunta: 'Qual coração bate mais rápido?' },
    ritmo: { rotulo: 'Toque no ritmo', segundos: 15, pergunta: 'Toque no ritmo do coração (6 toques)' },
    som: { rotulo: 'De quem é?', segundos: 10, pergunta: 'De quem é esse coração?' },
    fila: { rotulo: 'Fila do coração', segundos: 15, pergunta: 'Toque do mais LENTO ao mais RÁPIDO' },
    onde: { rotulo: 'Onde fica?', segundos: 10, pergunta: 'Toque onde fica o coração' },
  };
  // Nestes bichos o lugar do coração no desenho é só aproximado: ficam fora do "Onde fica?".
  const SEM_LUGAR = new Set(['polvo', 'lula', 'lagosta', 'caranguejo', 'concha', 'inseto', 'aranha', 'caracol']);

  function criarModos({ banco, alternativas, anatomia, sortear = Math.random }) {
    const porNome = new Map(banco.map((a) => [a.nome, a]));
    const embaralhar = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = sortear() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

    const serve = {
      ritmo: (a) => a.bpm >= 30 && a.bpm <= 220,           // dá para tocar com o dedo
      som: (a) => a.bpm >= 20 && a.bpm <= 420,             // dá para ouvir a diferença
      onde: (a) => !SEM_LUGAR.has(a.desenho),
      duelo: (a) => a.bpm > 0,
      fila: (a) => a.bpm > 0,
    };
    // n bichos bem diferentes entre si (no desenho e no ritmo), começando por "primeiro"
    function grupoDe(primeiro, base, n, razao) {
      const lista = [primeiro];
      for (const a of embaralhar([...base])) {
        if (lista.length === n) break;
        if (lista.every((b) => b.desenho !== a.desenho && Math.max(a.bpm, b.bpm) / Math.min(a.bpm, b.bpm) >= razao)) lista.push(a);
      }
      return lista.length === n ? lista : null;
    }

    function rodada(modo, a, base) {
      const r = { modo, nome: a.nome };
      if (modo === 'classico') r.opcoes = alternativas(a.bpm);
      else if (modo === 'duelo' || modo === 'fila' || modo === 'som') {
        const n = modo === 'duelo' ? 2 : 4, razao = modo === 'som' ? 1.7 : 1.35;
        const juntos = grupoDe(a, base, n, razao) || grupoDe(a, banco.filter(serve[modo]), n, razao);
        if (!juntos) return null;
        r.opcoes = embaralhar(juntos.map((x) => x.nome));
      }
      return r;
    }

    // Sorteia as rodadas. "vistos" são os nomes que este aparelho já viu (ficam por último).
    function fila(modo, grupo, total, vistos = []) {
      const deste = banco.filter((a) => (grupo === 'Tudo' || a.grupo === grupo) && (!serve[modo] || serve[modo](a)));
      const base = deste.length >= 4 ? deste : banco.filter((a) => !serve[modo] || serve[modo](a));
      const ja = new Set(vistos);
      const ordem = [...embaralhar(base.filter((a) => !ja.has(a.nome))), ...embaralhar(base.filter((a) => ja.has(a.nome)))];
      const rodadas = [], n = Math.min(total || base.length, base.length);
      for (const a of ordem) {
        if (rodadas.length === n) break;
        const r = rodada(modo, a, base);
        if (r) rodadas.push(r);
      }
      return rodadas;
    }

    // Devolve null quando a resposta não faz sentido para a rodada.
    function nota(r, resposta) {
      const a = porNome.get(r.nome);
      if (r.modo === 'classico') return r.opcoes.includes(resposta) ? +(resposta === a.bpm) : null;
      if (r.modo === 'som') return r.opcoes.includes(resposta) ? +(resposta === a.nome) : null;
      if (r.modo === 'duelo') return r.opcoes.includes(resposta) ? +(porNome.get(resposta).bpm === Math.max(...r.opcoes.map((x) => porNome.get(x).bpm))) : null;
      if (r.modo === 'fila') {
        if (!Array.isArray(resposta) || resposta.length !== 4 || new Set(resposta).size !== 4 || !resposta.every((x) => r.opcoes.includes(x))) return null;
        const certa = emOrdem(r), lugares = resposta.filter((x, i) => x === certa[i]).length;
        return lugares === 4 ? 1 : lugares / 8;
      }
      if (r.modo === 'ritmo') {
        const v = Number(resposta);
        if (!(v >= 5 && v <= 1000)) return null;
        return Math.max(0, 1 - Math.abs(Math.log(v / a.bpm)) / Math.LN2);
      }
      if (r.modo === 'onde') {
        const u = Number(resposta && resposta.u), v = Number(resposta && resposta.v);
        if (!Number.isFinite(u) || !Number.isFinite(v)) return null;
        const [hu, hv] = anatomia[a.desenho === 'crianca' ? 'humano' : a.desenho].h, d = Math.hypot(u - hu, v - hv); // na grade 0..10 do desenho
        return d <= 1 ? 1 : Math.max(0, 1 - (d - 1) / 2.5);
      }
      return null;
    }
    const emOrdem = (r) => [...r.opcoes].sort((x, y) => porNome.get(x).bpm - porNome.get(y).bpm);

    return { fila, nota, emOrdem };
  }
  criarModos.MODOS = MODOS;
  return criarModos;
});
