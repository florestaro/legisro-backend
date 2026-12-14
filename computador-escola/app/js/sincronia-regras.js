// Regras da sincronização do progresso do aluno entre dois lugares (o PC da igreja e o link público, ou dois PCs).
// Este arquivo é "puro": não lê disco nem rede. Quem usa: src/sincronia.js (agente do computador do instrutor) e
// scripts/servidor-sincronia.js (servidor de referência). Os dois lados usam a mesma regra, então o resultado é igual.
//
// A regra de mesclar (nada de progresso se perde, e nada se paga duas vezes):
//  • lições, medalhas, digitação, missões: o que foi feito em qualquer lugar vale (verdadeiro vence falso,
//    o maior número vence, a data mais antiga de conclusão fica);
//  • moedas: contas de 3 vias com a "base" (a carteira da última sincronização): saldo = a + b − base, e o prêmio
//    com a mesma "chave" nos dois lados é descontado uma vez (não paga duas vezes a mesma aula);
//  • o que só o instrutor muda (liberadas, trilha, modoDesafio, monitor, ajudas): vale o do lado "do instrutor";
//  • o resto (banco, praça, preferências): vale o lado que mudou por último ("maisNovo").
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else { raiz.CE = raiz.CE || {}; raiz.CE.sincroniaRegras = fabrica(); }
})(typeof self !== 'undefined' ? self : this, function () {
  const SO_INSTRUTOR = ['liberadas', 'trilha', 'modoDesafio', 'monitor', 'ajudas'];
  const COM_REGRA_PROPRIA = ['carteira', 'banco', ...SO_INSTRUTOR];
  const MAX_EXTRATO = 60;
  const ehObjeto = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const clonar = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
  const dinheiro = (n) => Math.round((Number(n) || 0) * 100) / 100;

  // Mescla "o que foi feito" (nunca perde progresso). "primeiro" desempata textos diferentes.
  function mesclarValor(a, b, primeiro) {
    if (a === undefined || a === null) return clonar(b);
    if (b === undefined || b === null) return clonar(a);
    if (typeof a === 'boolean' && typeof b === 'boolean') return a || b;
    if (typeof a === 'number' && typeof b === 'number') return Math.max(a, b);
    if (ehObjeto(a) && ehObjeto(b)) {
      const r = {};
      new Set([...Object.keys(a), ...Object.keys(b)]).forEach((k) => { r[k] = mesclarValor(a[k], b[k], primeiro); });
      return r;
    }
    if (Array.isArray(a) && Array.isArray(b)) {
      // listas (histórico de erros, por exemplo): a união sem repetir, a do lado mais novo primeiro
      const visto = new Set(), r = [];
      [...a, ...b].forEach((x) => { const k = JSON.stringify(x); if (!visto.has(k)) { visto.add(k); r.push(clonar(x)); } });
      return r.slice(0, 200);
    }
    return clonar(primeiro === 'b' ? b : a);
  }

  const lerCarteira = (c) => ({
    saldo: Number(c && c.saldo) || 0,
    desde: (c && c.desde) || null,
    chaves: ehObjeto(c && c.chaves) ? c.chaves : {},
    extrato: Array.isArray(c && c.extrato) ? c.extrato : [],
  });

  // Moedas: a + b − base, descontando o prêmio que os dois lados pagaram (mesma chave, fora da base).
  function mesclarCarteira(a, b, base) {
    if (!a && !b) return undefined;
    const A = lerCarteira(a), B = lerCarteira(b), Z = lerCarteira(base);
    const chaves = { ...B.chaves };
    Object.entries(A.chaves).forEach(([k, v]) => { chaves[k] = chaves[k] ? Math.min(chaves[k], v) : v; });
    let saldo = A.saldo + B.saldo - Z.saldo;
    const valorDaChave = (k) => {
      const e = [...A.extrato, ...B.extrato].find((x) => x && x.chave === k);
      return e ? Number(e.valor) || 0 : 0;
    };
    Object.keys(A.chaves).forEach((k) => {
      if (B.chaves[k] && !Z.chaves[k]) saldo -= valorDaChave(k); // pagou nos dois lados: conta uma vez
    });
    // Extrato: os mais novos, sem repetir a mesma linha
    const visto = new Set();
    const extrato = [...A.extrato, ...B.extrato]
      .filter((x) => { const k = JSON.stringify(x); if (visto.has(k)) return false; visto.add(k); return true; })
      .sort((x, y) => (Number(y.em) || 0) - (Number(x.em) || 0)).slice(0, MAX_EXTRATO);
    return { saldo: Math.max(0, dinheiro(saldo)), desde: A.desde && B.desde ? Math.min(A.desde, B.desde) : A.desde || B.desde, chaves, extrato };
  }

  // Junta dois progressos do mesmo aluno. opcoes: { base (carteira da última sincronização), instrutor: 'a'|'b'
  // (de que lado valem os campos só do instrutor), maisNovo: 'a'|'b' (o lado que mudou por último) }.
  function mesclarProgresso(a, b, opcoes = {}) {
    a = ehObjeto(a) ? a : {}; b = ehObjeto(b) ? b : {};
    const instrutor = opcoes.instrutor === 'b' ? 'b' : 'a';
    const maisNovo = opcoes.maisNovo === 'b' ? 'b' : 'a';
    const A = { ...a }, B = { ...b };
    COM_REGRA_PROPRIA.forEach((k) => { delete A[k]; delete B[k]; });
    const r = mesclarValor(A, B, maisNovo);
    const carteira = mesclarCarteira(a.carteira, b.carteira, opcoes.base);
    if (carteira) r.carteira = carteira;
    const doNovo = maisNovo === 'a' ? (a.banco || b.banco) : (b.banco || a.banco);
    if (doNovo) r.banco = clonar(doNovo);
    const lado = instrutor === 'a' ? a : b, outro = instrutor === 'a' ? b : a;
    SO_INSTRUTOR.forEach((k) => {
      const v = lado[k] !== undefined ? lado[k] : outro[k];
      if (v !== undefined) r[k] = clonar(v);
    });
    return r;
  }

  // O que a próxima mesclagem precisa lembrar (a "base"): só as moedas.
  const baseDe = (progresso) => { const c = lerCarteira(progresso && progresso.carteira); return { saldo: c.saldo, chaves: { ...c.chaves } }; };

  // Uma "impressão digital" das moedas, para reconhecer um cartão que já foi juntado.
  const marcaDaCarteira = (c) => { const x = lerCarteira(c); const t = JSON.stringify([x.saldo, Object.keys(x.chaves).sort(), x.extrato.length]); let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };

  // Contas das mudanças, para mostrar ao instrutor ("o que a sincronização trouxe").
  function resumo(antes, depois) {
    const feitas = (p) => Object.values((p && p.licoes) || {}).filter((l) => l && l.concluida).length;
    const medalhas = (p) => Object.keys((p && p.medalhas) || {}).length;
    const moedas = (p) => Number(p && p.carteira && p.carteira.saldo) || 0;
    return { licoes: feitas(depois) - feitas(antes), medalhas: medalhas(depois) - medalhas(antes), moedas: moedas(depois) - moedas(antes) };
  }
  const mudou = (antes, depois) => JSON.stringify(antes || {}) !== JSON.stringify(depois || {});

  // ---------- Código do aluno ----------
  // Um código curto e fácil de ditar, igual nos dois lugares ("ROR-7K4M-93"). Sem letras que se confundem (0/O, 1/I).
  const ALFABETO = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  function novoCodigo(aleatorio = Math.random) {
    const pega = (n) => Array.from({ length: n }, () => ALFABETO[Math.floor(aleatorio() * ALFABETO.length) % ALFABETO.length]).join('');
    const corpo = pega(4) + pega(2);
    return `CE-${corpo.slice(0, 4)}-${corpo.slice(4)}${digito(corpo)}`;
  }
  // O último caractere confere se o código foi digitado certo.
  function digito(corpo) {
    let s = 0;
    for (let i = 0; i < corpo.length; i++) s += (ALFABETO.indexOf(corpo[i]) + 1) * (i + 3);
    return ALFABETO[s % ALFABETO.length];
  }
  function normalizarCodigo(texto) {
    const cru = String(texto || '').trim().toUpperCase();
    const t = (/^CE[-\s]/.test(cru) ? cru.slice(2) : cru).replace(/[^A-Z0-9]/g, '');
    if (t.length !== 7) return null;
    if (digito(t.slice(0, 6)) !== t[6]) return null;
    if (![...t].every((c) => ALFABETO.includes(c))) return null;
    return `CE-${t.slice(0, 4)}-${t.slice(4)}`;
  }

  // ---------- Cartão de progresso (arquivo ou texto, sem internet) ----------
  // Texto "CE1.<conteúdo em base64>.<conferência>": vai num pendrive, no WhatsApp ou impresso em letras pequenas.
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  const paraBase64 = (s) => (typeof Buffer !== 'undefined' ? Buffer.from(s, 'utf8').toString('base64') : btoa(unescape(encodeURIComponent(s))));
  const deBase64 = (s) => (typeof Buffer !== 'undefined' ? Buffer.from(s, 'base64').toString('utf8') : decodeURIComponent(escape(atob(s))));

  function criarCartao({ codigo, nome, progresso, em = Date.now() }) {
    const corpo = JSON.stringify({ v: 1, codigo, nome: String(nome || '').slice(0, 60), em, progresso });
    const b64 = paraBase64(corpo).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return `CE1.${b64}.${hash(b64)}`;
  }
  function lerCartao(texto) {
    const partes = String(texto || '').trim().split('.');
    if (partes.length !== 3 || partes[0] !== 'CE1') throw new Error('Isto não parece um cartão de progresso do Computador Escola.');
    if (hash(partes[1]) !== partes[2]) throw new Error('O cartão está incompleto ou foi alterado. Gere o cartão de novo.');
    let o;
    try { o = JSON.parse(deBase64(partes[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch { throw new Error('Não consegui abrir o cartão.'); }
    if (!o || o.v !== 1 || !normalizarCodigo(o.codigo) || !ehObjeto(o.progresso)) throw new Error('O cartão não tem um progresso válido.');
    return { codigo: normalizarCodigo(o.codigo), nome: String(o.nome || ''), em: Number(o.em) || 0, progresso: o.progresso };
  }

  return { SO_INSTRUTOR, mesclarProgresso, mesclarCarteira, baseDe, marcaDaCarteira, resumo, mudou, novoCodigo, normalizarCodigo, criarCartao, lerCartao };
});
