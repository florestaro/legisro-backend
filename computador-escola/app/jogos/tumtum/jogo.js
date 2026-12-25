// Som, menu e o desenho da cena. Quem conduz a partida é sala.js.
const $ = id => document.getElementById(id);
const num = v => v.toLocaleString('pt-BR', { maximumFractionDigits: v < 1 ? 2 : 1 });
const frase = bpm => !bpm ? 'o coração está parado'
  : bpm < 60 ? `1 batida a cada ${num(60 / bpm)} segundos` : `${num(bpm / 60)} por segundo`;
const agora = () => performance.now() / 1000;
const cor = bpm => bpm >= 500 ? '#ffd23f' : bpm >= 200 ? '#ff9b4a' : bpm >= 100 ? '#ff6b8f' : bpm >= 50 ? '#ff7a5c' : bpm >= 25 ? '#c79bff' : '#5fc8ff';
const porNome = new Map(BANCO.map(a => [a.nome, a]));
const MODOS = CE.tumtumModos.MODOS;

function tela(id) { document.querySelectorAll('.tela').forEach(s => s.classList.toggle('on', s.id === id)); }

// ---------- som ----------
let audio, comSom = true;
function ligarSom() { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); }
addEventListener('pointerdown', ligarSom);
function tom(freq, dur, vol, quando = 0, tipo = 'sine') {
  if (!comSom || !audio) return;
  const t = audio.currentTime + quando, o = audio.createOscillator(), g = audio.createGain();
  o.type = tipo; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * .6, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur);
}
function tumTum(bpm) {
  if (bpm > 360) return tom(130, .04, .5);         // rápido demais para duas batidas
  tom(110, .11, .9); tom(150, .08, .5, Math.min(.17, 18 / bpm));
}

// ---------- menu ----------
let modo = 'classico', grupo = 'Tudo', tamanho = 10;
function chips(id, itens, marcado, escolher) {
  $(id).replaceChildren(...itens.map(([rotulo, v]) => {
    const b = document.createElement('button'); b.className = 'chip' + (v === marcado() ? ' on' : ''); b.textContent = rotulo;
    b.onclick = () => { escolher(v); chips(id, itens, marcado, escolher); };
    return b;
  }));
}
chips('modos', Object.entries(MODOS).map(([k, m]) => [m.rotulo, k]), () => modo, v => modo = v);
chips('tamanhos', [['10 rodadas', 10], ['25', 25], ['todas', 0]], () => tamanho, v => tamanho = v);
$('grupos').replaceChildren(...['Tudo', ...Object.keys(GRUPOS)].map(g => new Option(g === 'Tudo' ? 'Todos os temas' : g, g)));
$('grupos').onchange = () => grupo = $('grupos').value;
$('total').textContent = `${BANCO.length} corações no banco`;
$('som').onclick = () => { comSom = !comSom; $('som').textContent = 'som: ' + (comSom ? 'sim' : 'não'); };

// ---------- cena ----------
// O que desenhar. sala.js troca este objeto a cada tela; "menu" é o desfile da abertura.
let cena = { tipo: 'menu' };
const tela2d = $('cena').getContext('2d');
const pulsos = new Map();   // chave -> { proxima, em }
let ondas = [];

// Faz o coração "chave" bater em bpm. Devolve a força da batida (0..1) para o brilho.
function bater(chave, bpm, t, som) {
  if (!bpm) return 0;
  let p = pulsos.get(chave);
  if (!p) pulsos.set(chave, p = { proxima: t, em: -9 });
  if (t >= p.proxima) {
    p.proxima = Math.max(p.proxima + 60 / bpm, t + 30 / bpm);
    p.em = t; ondas.push({ t, chave });
    if (som) tumTum(bpm);
  }
  return Math.max(0, 1 - (t - p.em) / Math.min(.3, 40 / bpm));
}

function desenharOndas(chave, x, y, c, t, alcance = 52) {
  ondas.filter(o => o.chave === chave && t - o.t < .9).forEach(o => {
    const idade = (t - o.t) / .9, raio = alcance / 4 + idade * alcance;
    tela2d.globalAlpha = .75 * (1 - idade); tela2d.fillStyle = c;
    for (const lado of [0, Math.PI]) for (let a = -.8; a <= .8; a += 1.5 / raio) tela2d.fillRect(x + Math.cos(a + lado) * raio | 0, y + Math.sin(a + lado) * raio * .8 | 0, 2, 1);
    tela2d.globalAlpha = 1;
  });
}

function eletro(bpm, c, t) {
  const g = tela2d;
  g.fillStyle = bpm ? c : '#4a56a0';
  const periodo = bpm ? Math.max(9, Math.min(225, 3600 / bpm)) : 0;
  let antes = 180;
  for (let x = 32; x < 238; x++) {
    const f = periodo ? ((x + t * 60) % periodo) : -1;
    const y = f >= 0 && f < 3 ? 169 : f >= 3 && f < 6 ? 188 : 180;
    g.fillRect(x, Math.min(y, antes), 1, Math.abs(y - antes) + 1); antes = y;
  }
}

// Onde cada bicho fica na tela: "lugar" é o centro (x), o chão e o tamanho máximo.
function caixa(nomeDesenho, lugar, t) {
  const sp = sprite(nomeDesenho, lugar.maxW, lugar.maxH);
  const boia = DESENHOS[nomeDesenho].mar ? Math.round(Math.sin(t * 1.4 + lugar.x) * 3) - 8 : 0;
  return { sp, ox: Math.round(lugar.x - sp.W / 2), oy: lugar.chao - sp.H + 1 + boia };
}

// grade 0..10 do desenho <-> ponto da tela (usado no "Onde fica?")
const paraGrade = (b, x, y) => ({ u: (x - b.ox - 2) / (b.sp.W - 4) * 10, v: (y - b.oy - 2) / (b.sp.H - 4) * 10 });
const daGrade = (b, p) => [b.ox + 2 + p.u / 10 * (b.sp.W - 4), b.oy + 2 + p.v / 10 * (b.sp.H - 4)];

function bicho(item, t) {
  const b = caixa(item.desenho, item, t), { sp, ox, oy } = b;
  const forte = bater(item.chave, item.bpm, t, item.som);
  const c = item.bpm ? cor(item.bpm) : '#8fa0e8';
  const hx = ox + sp.h[0], hy = oy + sp.h[1];
  tela2d.drawImage(corpoAceso(sp, c, forte), ox, oy);
  if (item.coracao !== false) {
    desenharOndas(item.chave, hx, hy, c, t, Math.min(52, item.maxH * .45));
    coracao(tela2d, hx, hy, forte, c, sp.miniatura);
  }
  return b;
}

const DESFILE = [['elefante', 30], ['coelho', 240], ['lobo', 70], ['baleia', 8], ['gato', 150]];
function desenhar() {
  const g = tela2d, t = agora();
  ondas = ondas.filter(o => t - o.t < .9).slice(-24);
  if (cena.tipo === 'menu') {
    const [nome, bpm] = DESFILE[(t / 3 | 0) % DESFILE.length], mar = DESENHOS[nome].mar;
    cenario(g, t, 172, mar ? 62 : 0, false);
    bicho({ desenho: nome, bpm, x: LARG / 2, chao: 172, maxW: 150, maxH: 46, chave: 'menu' + nome }, t);
  } else if (cena.tipo === 'fim') {
    cenario(g, t, 334, 0, false);
  } else {
    const itens = cena.itens, mar = itens.length === 1 && DESENHOS[itens[0].desenho].mar;
    cenario(g, t, 334, mar ? 112 : 0, true);
    itens.forEach(i => { i.caixa = bicho(i, t); });
    if (cena.coracaoGrande) { // "De quem é?" antes da resposta
      const bpm = cena.coracaoGrande.bpm, forte = bater('grande', bpm, t, cena.coracaoGrande.som);
      desenharOndas('grande', 135, 262, cor(bpm || 1), t, 80);
      g.save(); g.translate(135, 262); g.scale(4, 4); coracao(g, 0, 0, forte, cor(bpm || 1)); g.restore();
    }
    if (cena.marca && itens[0].caixa) {
      const [x, y] = daGrade(itens[0].caixa, cena.marca).map(Math.round);
      g.fillStyle = '#fff'; g.fillRect(x - 5, y, 11, 1); g.fillRect(x, y - 5, 1, 11);
    }
    if (cena.ecg !== undefined) eletro(cena.ecg, cor(cena.ecg || 1), t);
    if (cena.resta) {
      const resta = cena.resta(), s = Math.max(0, Math.ceil(resta));
      if ($('numero').textContent !== String(s)) {
        $('numero').textContent = s;
        if (s < cena.segundos && s > 0 && !cena.silencio) tom(s <= 3 ? 880 : 520, .07, .15, 0, 'square');
      }
      g.fillStyle = s <= 3 ? '#ff6b8f' : '#ffd23f'; g.fillRect(32, 192, Math.max(0, 206 * resta / cena.segundos) | 0, 3);
    }
  }
  requestAnimationFrame(desenhar);
}
Promise.all([document.fonts.ready, carregar]).then(() => requestAnimationFrame(desenhar));
