// Escape Room da Praça Escola: "O Laboratório do Prof. Lúmen". O jogo (app/jogos/escape-lumen/index.html) roda sem
// alterações, num quadro dentro da "ponte" (jogar.html), que o observa (window.LumenEscape.estado) e, quando o aluno escapa, manda o tempo
// que sobrou para o Banco dos Jogos (quanto mais tempo sobra, mais reais: veja app/js/escape-regras.js).
window.CE = window.CE || {};

(function () {
  CE.registrarApp({
    id: 'escape', nome: 'Escape Room', icone: '🔐', semIcone: true, largura: 1100, altura: 700,
    abrir(corpo) {
      corpo.classList.add('es-app');
      const quadro = CE.el('iframe', { class: 'es-quadro', src: 'jogos/escape-lumen/jogar.html', title: 'O Laboratório do Prof. Lúmen' });
      const aluno = !!(CE.sessao.usuario && CE.sessao.usuario.papel !== 'instrutor');
      const barra = CE.el('div', { class: 'es-barra' }, aluno
        ? '💵 Escape e ganhe reais no Banco dos Jogos: quanto mais tempo sobrar no relógio, mais você ganha (até R$ 10,00 por fuga, R$ 20,00 por dia).'
        : '💵 Os alunos ganham reais no Banco dos Jogos conforme o tempo que sobra ao escapar.');
      corpo.append(quadro, barra);
      async function ouvir(ev) {
        if (ev.source !== quadro.contentWindow || !ev.data || ev.data.de !== 'escape-lumen' || !ev.data.venceu) return;
        try {
          const r = await CE.api.chamar('escape:venceu', ev.data.venceu);
          if (r && r.texto) CE.avisar('🔐 ' + r.texto);
          if (r && r.centavos && CE.premios) CE.premios.buscar();
        } catch (e) { /* sem conexão: não paga esta vez */ }
      }
      window.addEventListener('message', ouvir);
      return { aoFechar() { window.removeEventListener('message', ouvir); quadro.remove(); return true; } };
    },
  });
})();
