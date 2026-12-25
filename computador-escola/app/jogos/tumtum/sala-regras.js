// Tum-Tum em sala: as regras ficam aqui, num lugar só, sem rede e sem tela (mesmo molde dos jogos da Praça Escola).
// Hoje quem usa é o servidor.js; no Computador Escola, é src/canais.js (e app/js/api.js no modo de teste).
// O dono abre a sala, os outros entram, ele dá a largada e todos respondem a mesma pergunta ao mesmo tempo.
// O tempo é o do servidor: certa vale 100 + 10 por segundo que sobrou no relógio. Errada vale 0; nos modos com
// meio-acerto (ritmo, onde, fila) os dois valores são multiplicados pela precisão. Os modos estão em modos.js.
// Jogar sozinho usa estas mesmas regras no próprio aparelho: sem contagem e sem relógio na resposta (proxima()).
// No Computador Escola, aoTerminar (opcional) recebe o placar final de cada partida para pagar as moedas; o que ele
// devolve (por id do jogador) aparece na tela final de cada um.
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else { raiz.CE = raiz.CE || {}; raiz.CE.tumtumRegras = fabrica(); }
})(typeof self !== 'undefined' ? self : this, function () {
  const CONTAGEM = 3000, RESPOSTA = 7000;
  const TOLERANCIA = 400;          // resposta que chega um pouco depois do zero ainda vale (a rede atrasa)
  const SUMIU = 8000;              // sem pedir o estado por este tempo: a sala não espera por ele
  const PARADA = 30 * 60 * 1000;   // sala sem ninguém por meia hora é apagada
  const MAX_JOGADORES = 60;
  const texto = (v, n) => String(v == null ? '' : v).trim().slice(0, n);

  return function criarSalas({ banco, modos, MODOS, relogio = () => Date.now(), sortear = Math.random, aoTerminar = null }) {
    const porNome = new Map(banco.map((a) => [a.nome, a]));
    const salas = new Map();     // código -> sala
    const ondeEsta = new Map();  // id do usuário -> código

    const online = (s, t) => [...s.jogadores.values()].filter((p) => t - p.visto <= SUMIU);
    const duracao = (s) => MODOS[s.modo].segundos * 1000;

    function perguntar(s, quando) {
      s.fase = 'pergunta'; s.termina = quando + duracao(s);
      s.jogadores.forEach((p) => { p.resposta = null; });
    }
    function revelar(s, quando) { s.fase = 'resposta'; s.termina = quando + RESPOSTA; }

    function seguir(s, quando) {
      if (++s.n < s.fila.length) perguntar(s, quando);
      else { s.n = s.fila.length - 1; s.fase = 'fim'; terminou(s); }
    }
    // A partida acabou: avisa quem paga (uma vez por partida).
    function terminou(s) {
      s.premio = null;
      if (!aoTerminar) return;
      const jogadores = [...s.jogadores.values()].sort((a, b) => b.pontos - a.pontos || a.tempo - b.tempo || a.nome.localeCompare(b.nome))
        .map((p) => ({ id: p.id, nome: p.nome, avatar: p.avatar, turma: p.turma, papel: p.papel, pontos: p.pontos, certas: p.certas }));
      const dono = s.jogadores.get(s.dono);
      try {
        s.premio = aoTerminar({ chave: `tumtum:${s.codigo}:${s.criada}:${s.partida}`, sozinho: s.sozinho, modo: s.modo, grupo: s.grupo,
          rodadas: s.fila.length, turma: dono ? dono.turma : '', jogadores }) || null;
      } catch (erro) { s.premio = null; /* o placar não derruba a partida */ }
    }
    // Sem temporizadores: cada pedido primeiro põe a sala em dia com o relógio.
    function atualizar(s, t) {
      for (;;) {
        if (s.fase === 'contagem' && t >= s.termina) perguntar(s, s.termina);
        else if (s.fase === 'pergunta' && t > s.termina + TOLERANCIA) revelar(s, s.termina + TOLERANCIA);
        else if (s.fase === 'resposta' && !s.sozinho && t >= s.termina) seguir(s, s.termina);
        else return;
      }
    }
    // Todo mundo que está na sala já respondeu: não precisa esperar o relógio.
    function fecharSeTodos(s, t) {
      const ativos = online(s, t);
      if (s.fase === 'pergunta' && ativos.length && ativos.every((p) => p.resposta)) revelar(s, t);
    }

    function limpar(t) {
      for (const [codigo, s] of salas) {
        if (t - Math.max(...[...s.jogadores.values()].map((p) => p.visto), s.criada) > PARADA) {
          s.jogadores.forEach((p) => ondeEsta.delete(p.id));
          salas.delete(codigo);
        }
      }
    }

    function minha(usuario) {
      const s = salas.get(ondeEsta.get(usuario && usuario.id));
      if (!s) throw new Error('Você não está em nenhuma sala.');
      const t = relogio();
      atualizar(s, t);
      const p = s.jogadores.get(usuario.id);
      p.visto = t;
      return { s, p, t };
    }

    function publica(s, eu, t) {
      // o dono sumiu: o próximo que está na sala assume, para a partida não travar
      if (t - s.jogadores.get(s.dono).visto > SUMIU) s.dono = eu.id;
      const revelado = s.fase === 'resposta' || s.fase === 'fim';
      const ordem = [...s.jogadores.values()].sort((a, b) => b.pontos - a.pontos || a.tempo - b.tempo || a.nome.localeCompare(b.nome));
      const jogadores = ordem.map((p, i) => ({
        id: p.id, nome: p.nome, avatar: p.avatar, turma: p.turma, pontos: p.pontos, certas: p.certas, lugar: i + 1,
        online: t - p.visto <= SUMIU, respondeu: !!p.resposta, ganho: revelado && p.resposta ? p.resposta.ganho : 0,
      }));
      const rodada = s.fila && s.fila[s.n];
      let pergunta = null;
      if (rodada && (s.fase === 'pergunta' || s.fase === 'resposta')) {
        const a = porNome.get(rodada.nome);
        pergunta = { nome: rodada.nome, opcoes: rodada.opcoes || null };
        if (revelado && rodada.modo === 'fila') pergunta.ordem = modos.emOrdem(rodada);
        // no "De quem é?" o nome é o segredo: vai só o ritmo, para a tela tocar o som
        if (rodada.modo === 'som' && !revelado) { pergunta.nome = null; pergunta.bpm = a.bpm; }
      }
      const revisao = s.fase === 'fim' ? s.fila.map((x, i) => {
        const h = eu.hist[i];
        return { nome: x.nome, bpm: porNome.get(x.nome).bpm, nota: h ? h.nota : 0 };
      }) : null;
      return {
        codigo: s.codigo, fase: s.fase, agora: t, termina: s.termina, n: s.n, total: s.fila ? s.fila.length : s.pedidas,
        grupo: s.grupo, modo: s.modo, sozinho: s.sozinho, euId: eu.id, souDono: s.dono === eu.id, jogadores, pergunta, revisao,
        escolha: eu.resposta ? eu.resposta.valor : null, minhaNota: eu.resposta ? eu.resposta.nota : null,
        premio: s.fase === 'fim' && s.premio ? s.premio[eu.id] || null : null,
      };
    }

    function colocar(s, usuario, t) {
      if (s.jogadores.has(usuario.id)) return s.jogadores.get(usuario.id);
      if (s.jogadores.size >= MAX_JOGADORES) throw new Error('A sala está cheia.');
      const nome = texto(usuario.nome, 24) || 'Jogador';
      const p = { id: usuario.id, nome, avatar: texto(usuario.avatar, 8), turma: texto(usuario.turma, 40), papel: texto(usuario.papel, 12), pontos: 0, certas: 0, tempo: 0, resposta: null, hist: [], visto: t };
      s.jogadores.set(p.id, p);
      ondeEsta.set(p.id, s.codigo);
      return p;
    }

    function sair(usuario) {
      const s = salas.get(ondeEsta.get(usuario && usuario.id));
      ondeEsta.delete(usuario && usuario.id);
      if (!s) return true;
      s.jogadores.delete(usuario.id);
      if (!s.jogadores.size) salas.delete(s.codigo);
      else {
        if (s.dono === usuario.id) s.dono = s.jogadores.keys().next().value;
        fecharSeTodos(s, relogio());
      }
      return true;
    }

    return {
      criar(usuario, { grupo, total, modo, sozinho, vistos } = {}) {
        sair(usuario);
        const t = relogio();
        limpar(t);
        let codigo;
        do codigo = String(1000 + (sortear() * 9000 | 0)); while (salas.has(codigo));
        const s = {
          codigo, dono: usuario.id, criada: t, partida: 1, fase: 'espera', termina: 0, n: 0, fila: null, sozinho: !!sozinho,
          modo: Object.prototype.hasOwnProperty.call(MODOS, modo) ? modo : 'classico', vistos: Array.isArray(vistos) ? vistos : [],
          grupo: banco.some((a) => a.grupo === grupo) ? grupo : 'Tudo',
          pedidas: Math.max(0, Math.floor(Number(total)) || 0), jogadores: new Map(),
        };
        salas.set(codigo, s);
        return publica(s, colocar(s, usuario, t), t);
      },
      entrar(usuario, { codigo } = {}) {
        const s = salas.get(texto(codigo, 4));
        if (!s) throw new Error('Não existe sala com esse código.');
        if (ondeEsta.get(usuario.id) !== s.codigo) sair(usuario);
        const t = relogio();
        atualizar(s, t);
        const p = colocar(s, usuario, t);
        p.visto = t;
        return publica(s, p, t);
      },
      estado(usuario) {
        const { s, p, t } = minha(usuario);
        fecharSeTodos(s, t);
        return publica(s, p, t);
      },
      comecar(usuario) {
        const { s, p, t } = minha(usuario);
        if (s.dono !== p.id) throw new Error('Só quem criou a sala pode começar.');
        if (s.fase === 'espera') {
          s.fila = modos.fila(s.modo, s.grupo, s.pedidas, s.vistos); s.n = 0;
          if (s.sozinho) perguntar(s, t);
          else { s.fase = 'contagem'; s.termina = t + CONTAGEM; }
        }
        return publica(s, p, t);
      },
      responder(usuario, { n, valor } = {}) {
        const { s, p, t } = minha(usuario);
        // vale uma resposta só, e só para a pergunta que está na tela
        if (s.fase === 'pergunta' && Number(n) === s.n && !p.resposta) {
          const nota = modos.nota(s.fila[s.n], valor);
          if (nota !== null) {
            const resta = Math.max(0, s.termina - t) / 1000;
            const ganho = Math.round(100 * nota) + Math.round(resta * 10 * nota);
            p.resposta = { valor, ganho, nota };
            p.hist[s.n] = { nota };
            p.pontos += ganho;
            if (nota >= .8) { p.certas++; p.tempo += duracao(s) / 1000 - resta; }
            fecharSeTodos(s, t);
          }
        }
        return publica(s, p, t);
      },
      // Só para quem joga sozinho: passa da resposta para a próxima rodada.
      proxima(usuario) {
        const { s, p, t } = minha(usuario);
        if (s.sozinho && s.fase === 'resposta') seguir(s, t);
        return publica(s, p, t);
      },
      // Jogar de novo com a mesma turma: zera o placar e volta para a sala de espera.
      reiniciar(usuario) {
        const { s, p, t } = minha(usuario);
        if (s.dono !== p.id) throw new Error('Só quem criou a sala pode abrir outra partida.');
        if (s.fase === 'fim') {
          s.fase = 'espera'; s.fila = null; s.n = 0; s.partida++; s.premio = null;
          s.jogadores.forEach((x) => { x.pontos = 0; x.certas = 0; x.tempo = 0; x.resposta = null; x.hist = []; });
        }
        return publica(s, p, t);
      },
      sair,
    };
  };
});
