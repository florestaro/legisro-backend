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
        class: 'es-quadro', 'data-escape': 'quadro', title: 'O Laboratório do Prof. Lúmen (escape room)', src: 'escape-room/index.html',
        style: 'flex:1;width:100%;border:0;background:#0c0a14;',
      });
      corpo.append(resultado, quadro);
      const ouvir = (e) => {
        if (e.source !== quadro.contentWindow) return;
        const r = CE.escapeRegras.resumo(e.data);
        if (!r) return;
        resultado.textContent = `${r.venceu ? '🎉' : '⏰'} ${r.texto}`;
        resultado.hidden = false;
        CE.emitir('escape:fim', { venceu: r.venceu, estrelas: r.estrelas });
        // O tempo que sobrou vira reais no Banco dos Jogos (o servidor confere e paga uma vez só por partida).
        if (r.venceu && CE.api && CE.api.chamar) {
          CE.api.chamar('escape:venceu', { id: e.data.id, restante: e.data.restante, total: e.data.total })
            .then((p) => { if (p && p.texto) { resultado.textContent += ` · ${p.texto}`; } })
            .catch(() => {});
        }
      };
      window.addEventListener('message', ouvir);
      return { aoFechar() { window.removeEventListener('message', ouvir); return true; } };
    },
  });
})();
