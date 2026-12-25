// Conduz a partida, sozinho ou em sala. As duas usam as mesmas regras (sala-regras.js): sozinho elas rodam
// aqui mesmo (funciona sem internet e sem servidor); em sala, no servidor, por chamar().
// No Computador Escola, é só trocar o chamar() pelos canais de lá (CE.api.chamar).
const local = CE.tumtumRegras({
  banco: BANCO, MODOS,
  modos: CE.tumtumModos({ banco: BANCO, alternativas, anatomia: ANATOMIA }),
});
const EU = { id: 'eu', nome: 'Eu' };
const PAUSA_VIDEO = 6;
let ficha = sessionStorage.getItem('tumtum-ficha');
let multi = false, video = false, sala = null, ciclo = 0, desvio = 0, desenhada = '', reveladoEm = 0, toques = [], escolhidos = [];

// No Computador Escola o jogo roda num quadro dentro da janela: tudo (sozinho também) vai para a janela, que chama
// os canais tumtum:* do servidor da sala. Assim os pontos são contados lá e a partida pode valer moedas.
const NO_CE = window.parent !== window;
const naFila = new Map();
let pedidos = 0;
if (NO_CE) {
  document.documentElement.classList.add('no-ce');
  addEventListener('message', ev => {
    const d = ev.source === parent && ev.data, p = d && naFila.get(d.tumtumResposta);
    if (!p) return;
    naFila.delete(d.tumtumResposta);
    if (d.erro) p.nao(new Error(d.erro)); else p.sim(d.valor);
  });
}
function pelaJanela(canal, dados) {
  return new Promise((sim, nao) => {
    const id = ++pedidos;
    naFila.set(id, { sim, nao });
    parent.postMessage({ tumtum: id, canal, dados }, '*');
    setTimeout(() => { if (naFila.delete(id)) nao(new Error('O Computador Escola não respondeu. Tente de novo.')); }, 10000);
  });
}

async function chamar(canal, dados = {}) {
  if (NO_CE) return pelaJanela(canal, dados);
  if (!multi) return local[canal](EU, dados);
  let r;
  try { r = await (await fetch('api', { method: 'POST', body: JSON.stringify({ canal, ficha, dados }) })).json(); }
  catch { throw new Error('Sem conexão com a sala. Abra o jogo pelo abrir-sala.cmd.'); }
  if (r.erro) throw new Error(r.erro);
  if (r.ficha) sessionStorage.setItem('tumtum-ficha', ficha = r.ficha);
  return r.valor;
}

const aviso = t => { $('aviso').textContent = t; };
const nomeDigitado = () => { const n = $('apelido').value.trim(); if (n) localStorage.setItem('tumtum-apelido', n); return n; };
const lerVistos = () => JSON.parse(localStorage.getItem('tumtum-vistos') || '[]');
const guardarVisto = nome => localStorage.setItem('tumtum-vistos', JSON.stringify([...new Set(lerVistos()).add(nome)]));

async function pedir(canal, dados) {
  try {
    const estado = await chamar(canal, dados);
    aviso(''); mostrar(estado);
    if (!ciclo) repetir();
  } catch (e) { aviso(e.message); }
}

// pede o estado: sozinho é na memória (10x por segundo); em sala, 2x por segundo
function repetir() {
  ciclo = setTimeout(async () => {
    const meu = ciclo;
    try {
      const e = await chamar('estado');
      if (meu === ciclo) {
        mostrar(e);
        if (video && e.fase === 'resposta' && agora() - reveladoEm > PAUSA_VIDEO) mostrar(await chamar('proxima'));
      }
    } catch (e) {
      if (meu !== ciclo) return;
      if (e.message.startsWith('Você não está')) { largar(); return aviso('A sala foi encerrada.'); }
      $('nota').textContent = e.message;
    }
    if (meu === ciclo) repetir();
  }, multi ? 500 : NO_CE ? 250 : 100);
}

function parar() { clearTimeout(ciclo); ciclo = 0; sala = null; desenhada = ''; document.body.classList.remove('em-sala'); }

function menu() { parar(); multi = false; video = false; cena = { tipo: 'menu' }; tela('menu'); }

function largar() { // sai da sala e volta para a entrada
  parar(); sessionStorage.removeItem('tumtum-sala');
  cena = { tipo: 'menu' }; tela('sala'); pintarEntrada();
}

function pintarEntrada() { $('entrada').hidden = !!sala; $('espera').hidden = !sala; }

async function sozinho(comoVideo) {
  parar(); multi = false; video = comoVideo; ligarSom();
  await chamar('criar', { grupo, total: tamanho, modo: video ? 'classico' : modo, sozinho: true, vistos: video ? [] : lerVistos() });
  pedir('comecar');
}

function mostrar(e) {
  sala = e; desvio = e.agora / 1000 - agora();
  if (multi) { sessionStorage.setItem('tumtum-sala', e.codigo); document.body.classList.add('em-sala'); }
  if (e.fase === 'espera' || e.fase === 'contagem') return espera(e);
  if (e.fase === 'fim') return final(e);
  if (!$('jogo').classList.contains('on')) tela('jogo');

  const chave = `${e.n}:${e.fase}:${JSON.stringify(e.escolha)}`;
  const eu = e.jogadores.find(p => p.id === e.euId);
  $('placar').textContent = `${e.n + 1}/${e.total}` + (video ? '' : ` · ${eu.pontos} pts`) + (multi ? ` · ${eu.lugar}º` : '');
  if (multi && e.fase === 'pergunta' && e.escolha !== null) {
    const faltam = e.jogadores.filter(p => p.online && !p.respondeu).length;
    $('nota').textContent = `Resposta enviada. Falta${faltam === 1 ? ' 1 jogador' : `m ${faltam} jogadores`}.`;
  }
  if (chave === desenhada) return;
  const nova = !desenhada.startsWith(`${e.n}:`), acabouDeRevelar = e.fase === 'resposta' && !desenhada.startsWith(`${e.n}:resposta`);
  desenhada = chave;
  if (nova) { toques = []; escolhidos = []; pulsos.clear(); ondas = []; }
  if (acabouDeRevelar) { reveladoEm = agora(); pulsos.clear(); if (!multi && !video && e.pergunta.nome) guardarVisto(e.pergunta.nome); }
  montar(e, eu);
}

const responder = valor => pedir('responder', { n: sala.n, valor });

function botao(html, clique) {
  const b = document.createElement('button');
  b.innerHTML = html;
  if (clique && !video) b.onclick = clique; else b.disabled = true;
  return b;
}

const escapar = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

// De onde veio o número: [texto, endereço, 1 = fonte direta | 0 = indireta]. Gerado em fontes.js.
function mostrarFontes(nomes) {
  $('fonte').replaceChildren(...nomes.flatMap((n, i) => {
    const f = FONTES[n], antes = `${i ? ' · ' : ''}${nomes.length > 1 ? n + ': ' : ''}`;
    if (!f) return [antes + 'valor aproximado, sem fonte conferida'];
    const a = document.createElement('a');
    a.textContent = f[0]; a.href = f[1]; a.target = '_blank'; a.rel = 'noopener';
    return [antes + (f[2] ? 'Fonte: ' : 'Aproximado, a partir de: '), a];
  }));
}

// monta a tela de uma rodada (pergunta ou resposta) do modo atual
function montar(e, eu) {
  const m = e.modo, q = e.pergunta, revelado = e.fase === 'resposta', respondi = e.escolha !== null;
  const a = q.nome ? porNome.get(q.nome) : null;
  const opcoes = q.opcoes || [];
  const item = (nome, lugar, extra = {}) => ({ desenho: porNome.get(nome).desenho, chave: nome, ...lugar, ...extra });
  const unico = { x: 135, chao: 334, maxW: 250, maxH: 132 };
  const depois = (n) => revelado ? { bpm: porNome.get(n).bpm } : {};
  const podeResponder = !revelado && !respondi;
  cena = { tipo: 'rodada', itens: [], segundos: MODOS[m].segundos, silencio: m === 'som' || m === 'ritmo' };
  if (!revelado) cena.resta = () => sala.termina / 1000 - desvio - agora();

  $('jogo').dataset.modo = m;
  $('opcoes').className = revelado && m === 'classico' ? 'revelado' : m === 'ritmo' || m === 'onde' ? 'uma' : '';
  $('nome').textContent = m === 'duelo' || m === 'fila' ? MODOS[m].rotulo : q.nome || 'Quem será?';   // nesses, o nome está nos botões
  $('unid').textContent = MODOS[m].pergunta;
  $('prox').hidden = true;
  let botoes = [], titulo = q.nome, numero = null, explica = '', notas = [];

  if (m === 'classico') {
    cena.itens = [item(a.nome, unico, revelado ? { bpm: a.bpm, som: true } : { coracao: true })];
    botoes = opcoes.map(v => {
      const b = botao(`${num(v)}<small>BPM</small>`, podeResponder && (() => responder(v)));
      if (revelado && v === a.bpm) b.classList.add('certa'); else if (v === e.escolha) b.classList.add(revelado ? 'errada' : 'marcada');
      return b;
    });
    if (revelado) { numero = a.bpm; explica = `BPM · ${frase(a.bpm)}`; notas = [a.nota]; }
    else cena.ecg = 0;
  } else if (m === 'duelo') {
    const rapido = opcoes.reduce((x, y) => porNome.get(y).bpm > porNome.get(x).bpm ? y : x);
    titulo = 'Duelo';
    cena.itens = opcoes.map((n, i) => item(n, { x: 70 + i * 130, chao: 322, maxW: 122, maxH: 104 }, { ...depois(n), som: revelado && n === rapido }));
    botoes = opcoes.map(n => {
      const b = botao(`<span class="longo">${escapar(n)}</span>${revelado ? `<small>${num(porNome.get(n).bpm)} BPM</small>` : ''}`, podeResponder && (() => responder(n)));
      if (revelado && n === rapido) b.classList.add('certa'); else if (n === e.escolha) b.classList.add(revelado ? 'errada' : 'marcada');
      return b;
    });
    if (revelado) { numero = porNome.get(rapido).bpm; explica = `BPM · ${rapido} é o mais rápido`; }
  } else if (m === 'som') {
    if (revelado) {
      cena.itens = [item(a.nome, unico, { bpm: a.bpm, som: true })];
      numero = a.bpm; explica = `BPM · ${frase(a.bpm)}`;
    } else {
      cena.coracaoGrande = { bpm: q.bpm, som: true }; cena.ecg = q.bpm;
    }
    botoes = opcoes.map(n => {
      const b = botao(`<span class="longo">${escapar(n)}</span>`, podeResponder && (() => responder(n)));
      if (revelado && n === a.nome) b.classList.add('certa'); else if (n === e.escolha) b.classList.add(revelado ? 'errada' : 'marcada');
      return b;
    });
  } else if (m === 'fila') {
    titulo = 'Fila do coração';
    const lugares = [[70, 250], [200, 250], [70, 312], [200, 312]];
    cena.itens = opcoes.map((n, i) => item(n, { x: lugares[i][0], chao: lugares[i][1], maxW: 112, maxH: 50 }, depois(n)));
    const minha = respondi ? e.escolha : escolhidos;
    botoes = opcoes.map(n => {
      const lugar = minha.indexOf(n) + 1, certo = revelado ? q.ordem.indexOf(n) + 1 : 0;
      const b = botao(`<span class="longo">${escapar(n)}</span><small>${revelado ? `${certo}º · ${num(porNome.get(n).bpm)} BPM` : lugar ? `${lugar}º` : '&nbsp;'}</small>`,
        podeResponder && (() => {
          const i = escolhidos.indexOf(n);
          if (i < 0) escolhidos.push(n); else escolhidos.splice(i, 1);
          if (escolhidos.length === 4) responder(escolhidos); else montar(sala, eu);
        }));
      if (revelado) b.classList.add(lugar === certo ? 'certa' : 'errada'); else if (lugar) b.classList.add('marcada');
      return b;
    });
    if (revelado) { numero = null; explica = 'BPM · do mais lento (1º) ao mais rápido (4º)'; }
  } else if (m === 'ritmo') {
    cena.itens = [item(a.nome, unico, revelado ? { bpm: a.bpm, som: true } : { coracao: false })];
    if (revelado) {
      numero = a.bpm; explica = respondi ? `BPM · você tocou ${num(e.escolha)} BPM` : `BPM · ${frase(a.bpm)}`;
    } else {
      const b = botao(respondi ? `Você tocou ${num(e.escolha)} BPM` : `TOQUE ♥ <small>${toques.length} de 6</small>`, null);
      if (podeResponder) {
        b.disabled = false;
        b.onpointerdown = () => {
          toques.push(agora());
          tom(110, .11, .9); ondas.push({ t: agora(), chave: a.nome });
          b.innerHTML = `TOQUE ♥ <small>${toques.length} de 6</small>`;
          if (toques.length === 6) {
            const vaos = toques.slice(1).map((t, i) => t - toques[i]).sort((x, y) => x - y);
            responder(Math.round(60 / vaos[2])); // a mediana ignora um toque fora do tempo
          }
        };
      }
      botoes = [b];
    }
  } else if (m === 'onde') {
    cena.itens = [item(a.nome, { x: 135, chao: 340, maxW: 250, maxH: 146 }, revelado ? { bpm: a.bpm, som: true } : { coracao: false })];
    cena.marca = e.escolha;
    if (revelado) { numero = a.bpm; explica = `BPM · o coração fica onde está batendo`; }
  }

  $('opcoes').replaceChildren(...botoes);
  mostrarFontes(!revelado || video || m === 'fila' ? [] : m === 'duelo' ? opcoes : [a.nome]);
  if (!revelado) { if (!respondi) $('nota').textContent = ''; return; }

  $('nome').textContent = titulo;
  $('numero').textContent = numero === null ? '♥' : num(numero);
  $('unid').textContent = explica;
  const acertei = e.minhaNota >= 1, quase = !acertei && e.minhaNota > 0;
  const veredito = video ? '' : acertei ? `Acertou! +${eu.ganho}. ` : quase ? `Quase! +${eu.ganho}. ` : respondi ? 'Errou. ' : 'Tempo esgotado. ';
  if (multi) {
    const acertaram = e.jogadores.filter(p => p.ganho).length;
    const tres = e.jogadores.slice(0, 3).map(p => `${p.lugar}º ${p.nome} ${p.pontos}`).join(' · ');
    $('nota').textContent = `${veredito}${acertaram} de ${e.jogadores.length} pontuaram.\n${tres}`;
  } else {
    $('nota').textContent = veredito + notas.filter(Boolean).join(' ');
    $('prox').hidden = video;
    $('prox').textContent = e.n + 1 < e.total ? 'PRÓXIMO' : 'VER RESULTADO';
  }
}

// "Onde fica?": o toque é na própria cena
$('jogo').addEventListener('pointerdown', ev => {
  if (!sala || sala.modo !== 'onde' || sala.fase !== 'pergunta' || sala.escolha !== null || ev.target.closest('button')) return;
  const r = $('palco').getBoundingClientRect(), caixaDoBicho = cena.itens[0].caixa;
  const x = (ev.clientX - r.left) / r.width * LARG, y = (ev.clientY - r.top) / r.height * ALT;
  if (!caixaDoBicho || y < 196 || y > 360) return;
  const p = paraGrade(caixaDoBicho, x, y);
  responder({ u: Math.round(p.u * 100) / 100, v: Math.round(p.v * 100) / 100 });
});

function linha(p, euId, direita, lugar = true) {
  const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('span');
  a.textContent = `${lugar ? p.lugar + 'º ' : ''}${p.nome}${p.id === euId ? ' (você)' : ''}`;   // textContent: o nome vem de outra pessoa
  b.textContent = direita;
  if (p.id === euId) li.className = 'eu';
  li.append(a, b);
  return li;
}

function espera(e) {
  if (!$('sala').classList.contains('on')) tela('sala');
  cena = { tipo: 'menu' }; desenhada = '';
  pintarEntrada();
  $('codigo').textContent = e.codigo;
  const contando = e.fase === 'contagem';
  $('resumo-sala').textContent = contando
    ? `Começa em ${Math.max(1, Math.ceil(e.termina / 1000 - desvio - agora()))}…`
    : `${e.jogadores.length} na sala · ${MODOS[e.modo].rotulo} · ${e.grupo} · ${e.total || 'todas as'} rodadas`;
  $('gente').replaceChildren(...e.jogadores.map(p => linha(p, e.euId, p.online ? '' : 'saiu?', false)));
  $('largada').hidden = !e.souDono || contando;
  $('espere').hidden = e.souDono || contando;
}

function final(e) {
  const chave = 'fim:' + e.jogadores.map(p => p.id + p.pontos).join();
  if (chave === desenhada) { $('denovo').hidden = !e.souDono; return; }
  desenhada = chave;
  tela('fim'); cena = { tipo: 'fim' };
  const eu = e.jogadores.find(p => p.id === e.euId);
  const certas = `${eu.certas} de ${e.total} certas · ${eu.pontos} pontos`, f = eu.certas / e.total;
  $('titulo').textContent = video ? 'Qual é o mais perto do seu?'
    : multi ? (eu.lugar === 1 ? 'Você venceu!' : `Você ficou em ${eu.lugar}º`)
    : f >= .8 ? 'Ouvido de cardiologista' : f >= .5 ? 'Bom pulso' : 'Coração de iniciante';
  $('pontos').textContent = video ? 'Do mais rápido ao mais lento' : certas + (e.premio ? `\n${e.premio}` : '');
  $('denovo').hidden = !e.souDono;
  if (multi) return $('resumo').replaceChildren(...e.jogadores.map(p => linha(p, e.euId, `${p.pontos} pts`)));
  $('resumo').replaceChildren(...[...e.revisao].sort((x, y) => y.bpm - x.bpm).map(x => {
    const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('span');
    a.textContent = `${video ? '' : x.nota >= .8 ? '✓ ' : '✗ '}${x.nome}`;
    b.textContent = `${num(x.bpm)} BPM`; b.style.cssText = `white-space:nowrap;color:${cor(x.bpm)}`;
    li.append(a, b);
    return li;
  }));
}

// ---------- botões ----------
$('apelido').value = localStorage.getItem('tumtum-apelido') || '';
$('jogar').onclick = () => sozinho(false);
$('show').onclick = () => sozinho(true);
$('turma').onclick = () => { parar(); multi = true; aviso(''); tela('sala'); pintarEntrada(); };
$('criar').onclick = () => pedir('criar', { nome: nomeDigitado(), grupo, total: tamanho, modo });
$('entrar').onclick = () => pedir('entrar', { nome: nomeDigitado(), codigo: $('cod').value });
$('largada').onclick = () => pedir('comecar');
$('volta-menu').onclick = () => { aviso(''); menu(); };
$('deixar').onclick = () => { chamar('sair').catch(() => {}); largar(); };
$('prox').onclick = () => pedir('proxima');
$('sair').onclick = $('voltar').onclick = () => {
  if (!multi) return menu();
  chamar('sair').catch(() => {}); largar();
};
$('denovo').onclick = () => multi ? pedir('reiniciar') : sozinho(video);
addEventListener('keydown', ev => {
  if (!sala || video || !$('jogo').classList.contains('on')) return;
  if (sala.fase === 'pergunta' && ev.key >= '1' && ev.key <= '4') $('opcoes').children[ev.key - 1]?.click();
  else if (sala.fase === 'resposta' && !multi && ev.key === 'ArrowRight') pedir('proxima');
});

// recarregou a página no meio da partida: volta para a mesma sala
if (ficha && sessionStorage.getItem('tumtum-sala')) { multi = true; tela('sala'); pintarEntrada(); pedir('entrar', { nome: localStorage.getItem('tumtum-apelido'), codigo: sessionStorage.getItem('tumtum-sala') }); }
