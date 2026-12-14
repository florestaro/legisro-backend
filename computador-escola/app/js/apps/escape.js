// "Escape Room do Prof. Lúmen": a janela do jogo de mistério. Abre pelo prédio do Escape Room na Praça Escola (🔐,
// ao lado da estação). O jogo é uma página só (app/escape-room/index.html), para uma pessoa só e sem rede: aqui ela
// roda num quadro dentro da janela e, quando a partida acaba, avisa (postMessage) para mostrarmos o resultado.
// As regras que não dependem da tela estão em app/js/escape-regras.js.
window.CE = window.CE || {};

(function () {
  CE.registrarApp({
    id: 'escape', nome: 'Escape Room do Prof. Lúmen', icone: '🔐', semIcone: true, largura: 1060, altura: 640,
    abrir(corpo) {
      corpo.classList.add('es-app');
      corpo.style.cssText = 'display:flex;flex-direction:column;padding:0;background:#0c0a14;';
      const resultado = CE.el('div', { class: 'es-resultado', 'data-escape': 'resultado', role: 'status', style: 'padding:6px 12px;background:#2b1b4f;color:#f3ecdf;font-size:14px;', hidden: true });
      const quadro = CE.el('iframe', {
        class: 'es-quadro', 'data-escape': 'quadro', title: 'Escape Room do Prof. Lúmen', src: 'escape-room/index.html',
        style: 'flex:1;width:100%;border:0;background:#0c0a14;',
      });
      // As fases: a 1 é o Laboratório (4 salas); a 2 é a Torre (8 quartos, mais difícil), INATIVA por enquanto
      // (o arquivo escape-room/fase2.html continua pronto: para ligar, troque ativa: false por true).
      const FASES = [{ n: 1, ativa: true, rotulo: '🧪 Fase 1 · Laboratório (4 salas)', src: 'escape-room/index.html', titulo: 'O Laboratório do Prof. Lúmen' },
        { n: 2, ativa: false, rotulo: '🗼 Fase 2 · A Torre (8 quartos, mais difícil)', src: 'escape-room/fase2.html', titulo: 'A Torre do Prof. Lúmen' }];
      const botoes = FASES.filter((fa) => fa.ativa).map((fa) => CE.el('button', { class: 'botao secundario pequeno', type: 'button', 'data-escape-fase': String(fa.n), onclick: () => trocar(fa) }, fa.rotulo));
      const barra = CE.el('div', { class: 'es-fases', style: 'display:flex;gap:8px;padding:6px 12px;background:#1d1730;', }, ...botoes);
      function trocar(fa) {
        quadro.src = fa.src; quadro.title = fa.titulo; resultado.hidden = true;
        botoes.forEach((b) => b.classList.toggle('principal', b.dataset.escapeFase === String(fa.n)));
      }
      botoes[0].classList.add('principal');
      corpo.append(...(botoes.length > 1 ? [barra] : []), resultado, quadro);
      const ouvir = (e) => {
        if (e.source !== quadro.contentWindow) return;
        const r = CE.escapeRegras.resumo(e.data);
        if (!r) return;
        resultado.textContent = `${r.venceu ? '🎉' : '⏰'} ${r.texto}`;
        resultado.hidden = false;
        CE.emitir('escape:fim', { venceu: r.venceu, estrelas: r.estrelas });
        // O tempo que sobrou vira reais no Banco dos Jogos (o servidor confere e paga uma vez só por partida).
        if (r.venceu && CE.api && CE.api.chamar) {
          CE.api.chamar('escape:venceu', { id: e.data.id, restante: e.data.restante, total: e.data.total, fase: e.data.fase })
            .then((p) => { if (p && p.texto) { resultado.textContent += ` · ${p.texto}`; } })
            .catch(() => {});
        }
      };
      window.addEventListener('message', ouvir);
      return { aoFechar() { window.removeEventListener('message', ouvir); return true; } };
    },
  });
})();
