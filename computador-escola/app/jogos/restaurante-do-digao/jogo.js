// Restaurante do Digão: roda o jogo (um Flash, restaurante-do-digao.swf) com o Ruffle, sem internet.
// Esta página fica num quadro dentro da janela do programa (app/js/apps/restaurante.js) e avisa a janela quando o
// jogo abriu (ou se deu erro) e o saldo de cada mês do jogo, com postMessage. O jogo não abre links nem acessa a rede.
(function () {
  const avisar = (estado, detalhe) => { try { window.parent.postMessage({ de: 'restaurante-do-digao', estado, detalhe: detalhe || '' }, '*'); } catch (erro) { /* sem janela em volta */ } };
  const aviso = document.getElementById('aviso');
  const mostrarErro = (texto) => { aviso.hidden = false; aviso.replaceChildren(Object.assign(document.createElement('span'), { textContent: '😕 O jogo não abriu.' }), Object.assign(document.createElement('small'), { textContent: texto })); };
  if (!window.RufflePlayer || typeof window.RufflePlayer.newest !== 'function') { mostrarErro('Faltou o arquivo do Ruffle (ruffle/ruffle.js).'); avisar('erro', 'sem ruffle'); return; }
  window.RufflePlayer.config = {
    publicPath: new URL('ruffle/', location.href).href,
    autoplay: 'on', unmuteOverlay: 'hidden', splashScreen: false, letterbox: 'on', backgroundColor: '#1b1b1b',
    contextMenu: 'off', showSwfDownload: false, warnOnUnsupportedContent: false, polyfills: false,
    // O fscommand (o aviso do saldo de cada mês, para o placar) só chega com allowScriptAccess e allowNetworking 'all'.
    // A rede continua fechada pela regra de segurança desta página (connect-src 'self': nada sai do computador) e o
    // jogo não abre links (openUrlMode 'deny').
    openUrlMode: 'deny', allowNetworking: 'all', allowScriptAccess: true, allowFullscreen: false, logLevel: 'error',
  };
  const player = window.RufflePlayer.newest().createPlayer();
  document.getElementById('jogo').appendChild(player);
  const api = typeof player.ruffle === 'function' ? player.ruffle(1) : player;
  let abriu = false;
  player.addEventListener('loadedmetadata', () => { abriu = true; aviso.hidden = true; avisar('carregou'); });
  player.addEventListener('loadeddata', () => { aviso.hidden = true; avisar('pronto'); });
  // Na versão de navegador publicada, o jogo vem embutido num .js (window.RD_SWF_BASE64), porque o site não serve .swf.
  const embutido = typeof window.RD_SWF_BASE64 === 'string' ? Uint8Array.from(atob(window.RD_SWF_BASE64), (c) => c.charCodeAt(0)) : null;
  Promise.resolve(api.load(embutido ? { data: embutido, swfFileName: 'restaurante-do-digao.swf' } : { url: new URL('restaurante-do-digao.swf', location.href).href }))
    .catch((erro) => { mostrarErro(String((erro && erro.message) || erro)); avisar('erro', String((erro && erro.message) || erro)); });
  // O jogo avisa, a cada mês, o saldo, o ano e o mês (o "mês 12" é o fechamento do ano), e avisa quando a rede
  // faliu: fscommand("digao", "[fim|]saldo|ano|mês"), posto no jogo por scripts/restaurante-do-digao/avisar-placar.py.
  // A janela do programa manda para o placar dos jogos, que paga moedas a quem fecha o ano sem falir.
  if (typeof api.addFSCommandHandler === 'function') {
    api.addFSCommandHandler((comando, valor) => {
      if (String(comando).toLowerCase() !== 'digao') return;
      const partes = String(valor).split('|');
      const fim = partes[0] === 'fim';
      if (fim) partes.shift();
      const [saldo, ano, mes] = partes.map(Number);
      if ([saldo, ano, mes].every(Number.isFinite)) avisar('mes', { saldo, ano, mes, fim });
    });
  }
  // Se demorar demais (computador muito lento), avisa sem travar: o jogo continua tentando.
  setTimeout(() => { if (!abriu) avisar('demorando'); }, 45000);
  // A janela do programa pode pedir para pausar (minimizada) e continuar.
  window.addEventListener('message', (ev) => {
    if (ev.source !== window.parent || !ev.data || ev.data.para !== 'restaurante-do-digao') return;
    try {
      // a interface nova do Ruffle chama de suspend/resume; a antiga (o próprio elemento), de pause/play
      if (ev.data.comando === 'pausar') (api.suspend ? api.suspend() : api.pause());
      else if (ev.data.comando === 'continuar') (api.resume ? api.resume() : api.play());
    } catch (erro) { /* ainda carregando */ }
  });
})();
