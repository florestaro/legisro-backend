// Agente de sincronização do progresso: roda no computador do instrutor (o servidor da sala de aula) e leva o
// progresso dos alunos para o servidor público (o "link") e traz de volta o que eles fizeram lá.
//
// DESLIGADO POR PADRÃO: sem "ativo" nas configurações, nada sai do computador. Sem internet, a sincronização
// fica para depois (o agente tenta de novo sozinho). Sem servidor, o "cartão de progresso" (arquivo ou texto)
// leva o progresso de um lugar para o outro à mão.
//
// O que vai pela internet: só o código do aluno (ex.: CE-7K4M-93X) e o progresso (aulas, moedas, medalhas).
// NUNCA vão o nome, a senha, os arquivos nem o e-mail do aluno. O contrato do servidor está em
// docs/SINCRONIZACAO.md; o servidor de referência, em scripts/servidor-sincronia.js.
const sr = require('../app/js/sincronia-regras');

const PADRAO = { ativo: false, url: '', sala: '', token: '', intervaloMin: 15 };
const INTERVALO_MIN = 5, INTERVALO_MAX = 240;
const TEMPO_LIMITE_MS = 15000;

function criarSincronia({ dados, buscar, agora = () => Date.now(), aqui = () => true }) {
  const http = buscar || ((...a) => fetch(...a));
  let timer = null, rodando = null;

  const config = () => ({ ...PADRAO, ...(dados.ler('sincronia-config', {}) || {}) });
  const estado = () => dados.ler('sincronia-estado', null) || { bases: {}, ultimo: null };

  // Para a tela: nunca devolve o token (só se existe).
  function ver() {
    const c = config(), e = estado();
    return { ativo: !!c.ativo, url: c.url, sala: c.sala, temToken: !!c.token, intervaloMin: c.intervaloMin, ultimo: e.ultimo,
      pendentes: Object.values(e.pendentes || {}).length, alunos: dados.alunosComCodigo().length };
  }

  function configurar(novo = {}) {
    const atual = config();
    const url = String(novo.url !== undefined ? novo.url : atual.url).trim().replace(/\/+$/, '');
    if (url && !/^https?:\/\/[^\s/]+/i.test(url)) throw new Error('O endereço do servidor precisa começar com https:// (ou http:// na rede da igreja).');
    const sala = String(novo.sala !== undefined ? novo.sala : atual.sala).trim().slice(0, 60);
    if (sala && !/^[a-zA-Z0-9_-]+$/.test(sala)) throw new Error('O nome da sala só pode ter letras, números, - e _.');
    const intervalo = Math.min(INTERVALO_MAX, Math.max(INTERVALO_MIN, Number(novo.intervaloMin !== undefined ? novo.intervaloMin : atual.intervaloMin) || PADRAO.intervaloMin));
    const ativo = novo.ativo !== undefined ? !!novo.ativo : atual.ativo;
    const token = novo.token ? String(novo.token).trim() : atual.token; // vazio = mantém o que já estava
    if (ativo && (!url || !sala || !token)) throw new Error('Para ligar, preencha o endereço do servidor, o nome da sala e a senha (token) da sincronização.');
    dados.salvar('sincronia-config', { ativo, url, sala, token, intervaloMin: intervalo });
    reiniciar();
    return ver();
  }

  // ---------- Cartão de progresso (sem internet) ----------
  function aluno(id) {
    const a = dados.alunosComCodigo().find((x) => x.id === id);
    if (!a) throw new Error('Aluno não encontrado.');
    return a;
  }
  const progressoDe = (id) => dados.ler(`progresso-${id}`, { licoes: {}, digitacao: {} });

  function gerarCartao(id) {
    const a = aluno(id);
    return { aluno: a.nome, codigo: a.codigo, nome: `cartao-${a.codigo}.ce`, texto: sr.criarCartao({ codigo: a.codigo, nome: a.nome, progresso: progressoDe(id), em: agora() }) };
  }

  // Quem vale nos campos só do instrutor: este computador ("a"). O lado que mudou por último: o cartão, se for mais novo.
  // "base" é a carteira que os dois lados tinham em comum (para as moedas não contarem duas vezes).
  function aplicar(id, remoto, { base, remotoMaisNovo = false } = {}) {
    const e = estado();
    const a = aluno(id);
    const local = progressoDe(id);
    // Um cartão (ou resposta) com as mesmas moedas de uma vez que já juntamos não vale de novo: as moedas gastas
    // depois não podem "voltar" por causa de um cartão velho.
    const marca = sr.marcaDaCarteira(remoto.carteira);
    const ant = e.bases[a.codigo] || {};
    const jaVisto = (ant.vistos || []).includes(marca);
    if (jaVisto) { remoto = { ...remoto, carteira: local.carteira }; base = sr.baseDe(local); }
    const novo = sr.mesclarProgresso(local, remoto, { base, instrutor: 'a', maisNovo: remotoMaisNovo ? 'b' : 'a' });
    const mudou = sr.mudou(local, novo);
    if (mudou) dados.salvar(`progresso-${id}`, novo);
    e.bases[a.codigo] = { carteira: sr.baseDe(novo), em: agora(), vistos: [...(ant.vistos || []), marca, sr.marcaDaCarteira(novo.carteira)].filter((v, i, l) => l.indexOf(v) === i).slice(-20) };
    dados.salvar('sincronia-estado', e);
    return { mudou, resumo: sr.resumo(local, novo), progresso: novo };
  }

  function importarCartao(texto) {
    const c = sr.lerCartao(texto);
    const a = dados.alunosComCodigo().find((x) => x.codigo === c.codigo);
    if (!a) throw new Error(`Este cartão é de ${c.nome || 'um aluno'} (${c.codigo}), que não está cadastrado neste computador. Cadastre o aluno e use "Ligar a um código" com ${c.codigo}.`);
    const ant = estado().bases[a.codigo] || {};
    const r = aplicar(a.id, c.progresso, { base: ant.carteira, remotoMaisNovo: c.em > (ant.em || 0) });
    return { aluno: a.nome, codigo: a.codigo, mudou: r.mudou, ...r.resumo };
  }

  // ---------- Servidor público ----------
  async function pedir(c, codigo, corpo) {
    const resposta = await http(`${c.url}/v1/salas/${encodeURIComponent(c.sala)}/alunos/${encodeURIComponent(codigo)}/sincronizar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${c.token}` },
      body: JSON.stringify(corpo),
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(TEMPO_LIMITE_MS) : undefined,
    });
    if (resposta.status === 401 || resposta.status === 403) throw Object.assign(new Error('O servidor não aceitou a senha (token) da sincronização.'), { definitivo: true });
    if (!resposta.ok) throw new Error(`O servidor respondeu com erro ${resposta.status}.`);
    return resposta.json();
  }

  // Sincroniza todos os alunos. Se a internet cair no meio, os que faltam ficam "pendentes" e entram na próxima volta.
  async function sincronizarAgora() {
    if (rodando) return rodando;
    rodando = (async () => {
      const c = config();
      if (!c.ativo) throw new Error('A sincronização está desligada. Ligue-a nas configurações.');
      const alunos = dados.alunosComCodigo();
      const r = { enviados: 0, trouxe: 0, falhas: 0, licoes: 0, medalhas: 0, moedas: 0, erro: null, em: agora() };
      for (const a of alunos) {
        try {
          const e = estado();
          const base = (e.bases[a.codigo] || {}).carteira;
          const enviado = progressoDe(a.id);
          const resp = await pedir(c, a.codigo, { v: 1, progresso: enviado, base, em: agora() });
          if (!resp || typeof resp.progresso !== 'object') throw new Error('Resposta inesperada do servidor.');
          // A resposta já tem tudo o que enviamos: a base agora é o que enviamos (o que o aluno fez durante o envio não se perde).
          const x = aplicar(a.id, resp.progresso, { base: sr.baseDe(enviado) });
          r.enviados++;
          if (x.mudou) { r.trouxe++; r.licoes += x.resumo.licoes; r.medalhas += x.resumo.medalhas; r.moedas += x.resumo.moedas; }
        } catch (erro) {
          r.falhas++; r.erro = r.erro || (erro.name === 'TimeoutError' || /fetch failed|ENOTFOUND|ECONN|network/i.test(String(erro.message)) ? 'Sem internet no momento. Tento de novo sozinho.' : erro.message);
          const e = estado(); e.pendentes = { ...(e.pendentes || {}), [a.codigo]: true }; dados.salvar('sincronia-estado', e);
          if (erro.definitivo) break;
        }
      }
      const e = estado();
      e.ultimo = { ...r, ok: r.falhas === 0 };
      if (!r.falhas) e.pendentes = {};
      dados.salvar('sincronia-estado', e);
      return e.ultimo;
    })().finally(() => { rodando = null; });
    return rodando;
  }

  // ---------- Relógio ----------
  function parar() { if (timer) { clearInterval(timer); timer = null; } }
  function iniciar() {
    parar();
    const c = config();
    if (!c.ativo) return false;
    timer = setInterval(() => { if (aqui()) sincronizarAgora().catch(() => {}); }, c.intervaloMin * 60 * 1000);
    if (timer.unref) timer.unref();
    return true;
  }
  const reiniciar = iniciar;

  return { ver, configurar, gerarCartao, importarCartao, sincronizarAgora, iniciar, parar,
    alunos: () => dados.alunosComCodigo(), ligar: (id, codigo) => dados.definirCodigo(id, codigo) };
}

module.exports = { criarSincronia, PADRAO };
