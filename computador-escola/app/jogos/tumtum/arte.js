// Acabamento em pixel art: silhueta -> corpo com volume, luz da lua, traços, olho; além do cenário e do coração.
const LARG = 270, ALT = 480;
const imagens = {};
const carregar = Promise.all(Object.entries(SILHUETAS).map(([k, v]) => {
  const im = imagens[k] = new Image(); im.src = 'data:image/svg+xml;base64,' + v;
  return im.decode();
}));
const sorte = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const quadro = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16 - .5);
const TONS = [[19, 24, 58], [27, 34, 76], [36, 45, 96], [47, 59, 118], [61, 77, 142], [80, 99, 168]];

const cache = {};
function sprite(nome, maxW, maxH) {
  const chave = nome + '|' + maxH; if (cache[chave]) return cache[chave];
  const d = DESENHOS[nome], an = ANATOMIA[d.img], im = imagens[d.img], K = 4;
  const f = Math.min(maxW / im.width, maxH / im.height) * (d.s || 1);
  const w = im.width * f, h = im.height * f, W = Math.ceil(w) + 4, H = Math.ceil(h) + 4;
  const X = v => 2 + v / 10 * w, Y = v => 2 + v / 10 * h;   // grade 0..10 -> pixels

  // máscara: pixel cheio se boa parte do bloco for coberta (preserva pernas finas)
  const gg = quadro(W * K, H * K).getContext('2d', { willReadFrequently: true });
  gg.drawImage(im, 2 * K, 2 * K, w * K, h * K);
  const a = gg.getImageData(0, 0, W * K, H * K).data;
  const mapa = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let n = 0; for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) n += a[((y * K + j) * W * K + x * K + i) * 4 + 3] > 128;
    mapa[y * W + x] = n >= K * K * .38;
  }
  const riscos = new Uint8Array(W * H);
  if (an.fecha) {
    const r = an.fecha, viz = (fonte, x, y, alvo) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const u = x + i, v = y + j; if ((u >= 0 && v >= 0 && u < W && v < H ? fonte[v * W + u] : 0) === alvo) return true; } return false; };
    const cheio = mapa.map((_, k) => viz(mapa, k % W, k / W | 0, 1) ? 1 : 0);
    const fechado = cheio.map((v, k) => v && !viz(cheio, k % W, k / W | 0, 0) ? 1 : 0);
    fechado.forEach((v, k) => { if (v && !mapa[k]) { mapa[k] = 1; riscos[k] = 1; } });
    const fora = new Uint8Array(W * H), fila = [0];              // tapa buracos que sobraram dentro do corpo
    while (fila.length) {
      const k = fila.pop(); if (k < 0 || k >= W * H || fora[k] || mapa[k]) continue;
      fora[k] = 1; fila.push(k - W, k + W); if (k % W) fila.push(k - 1); if (k % W < W - 1) fila.push(k + 1);
    }
    mapa.forEach((v, k) => { if (!v && !fora[k]) { mapa[k] = 1; riscos[k] = 1; } });
  }
  const m = (x, y) => x >= 0 && y >= 0 && x < W && y < H && mapa[y * W + x] === 1;

  // distância até a borda (duas passadas) -> corpo arredondado
  const dist = new Float32Array(W * H).map((_, k) => mapa[k] ? 999 : 0);
  const ve = (x, y) => x >= 0 && y >= 0 && x < W && y < H ? dist[y * W + x] : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x; if (mapa[k]) dist[k] = Math.min(dist[k], ve(x - 1, y) + 1, ve(x, y - 1) + 1, ve(x - 1, y - 1) + 1.4, ve(x + 1, y - 1) + 1.4); }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const k = y * W + x; if (mapa[k]) dist[k] = Math.min(dist[k], ve(x + 1, y) + 1, ve(x, y + 1) + 1, ve(x + 1, y + 1) + 1.4, ve(x - 1, y + 1) + 1.4); }
  const R = Math.max(7, Math.min(22, Math.max(w, h) * .13));
  let alt = dist.map(v => { const t = Math.min(v, R) / R; return Math.sqrt(t * (2 - t)) * R; });
  for (let p = 0; p < 3; p++) {
    const novo = alt.slice();
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = y * W + x; novo[k] = (alt[k] * 4 + (alt[k - 1] + alt[k + 1] + alt[k - W] + alt[k + W]) * 2 + alt[k - W - 1] + alt[k - W + 1] + alt[k + W - 1] + alt[k + W + 1]) / 16; }
    alt = novo;
  }

  const c = quadro(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), px = img.data;
  const borda = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x; if (!mapa[k]) continue;
    const nx = -((alt[k + 1] || 0) - (alt[k - 1] || 0)) * .75, ny = -((alt[k + W] || 0) - (alt[k - W] || 0)) * .75;
    const n = Math.hypot(nx, ny, 1), luz = (-.42 * nx - .72 * ny + .55) / n;   // lua no alto, à esquerda
    let t = .2 + luz * .62 + (.5 - y / H) * .3 + BAYER[(y & 3) * 4 + (x & 3)] * .13;
    let rgb = TONS[Math.max(0, Math.min(5, Math.floor(t * 6)))];
    const cima = !m(x, y - 1) || !m(x - 1, y), baixo = !m(x, y + 1) || !m(x + 1, y);
    if (cima || baixo) { borda[k] = 1; rgb = cima ? (y < H * .6 ? [199, 217, 255] : [146, 168, 236]) : [96, 114, 196]; }
    else if ((!m(x, y - 2) || !m(x - 2, y)) && y < H * .65) rgb = [92, 112, 184];
    else if (riscos[k]) rgb = [12, 16, 44];
    px.set([...rgb, 255], k * 4);
  }
  g.putImageData(img, 0, 0);

  // detalhes pintados só por cima do corpo, sem encostar no contorno
  const miolo = (x, y) => m(x, y) && !borda[y * W + x] && m(x - 1, y - 1) && m(x + 1, y + 1);
  const ponto = (x, y, cor) => { x |= 0; y |= 0; if (miolo(x, y)) { g.fillStyle = cor; g.fillRect(x, y, 1, 1); } };
  const linha = (pts, cor, grossura = 1, dy = 0) => {
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const [x0, y0, x1, y1] = [X(pts[i]), Y(pts[i + 1]), X(pts[i + 2]), Y(pts[i + 3])], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) || 1;
      for (let s = 0; s <= n; s++) for (let e = 0; e < grossura; e++) ponto(x0 + (x1 - x0) * s / n + e, y0 + (y1 - y0) * s / n + dy, cor);
    }
  };
  const poligono = (pts, cor) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let dentro = false; const n = pts.length / 2;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const xi = X(pts[2 * i]), yi = Y(pts[2 * i + 1]), xj = X(pts[2 * j]), yj = Y(pts[2 * j + 1]);
        if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) dentro = !dentro;
      }
      if (dentro) ponto(x, y, cor);
    }
  };
  const rnd = sorte(nome.length * 977 + nome.charCodeAt(0));
  const espalhar = (qtd, fazer) => { for (let i = 0, t = 0; i < qtd && t < qtd * 30; t++) { const x = rnd() * W | 0, y = rnd() * H | 0; if (miolo(x, y)) { fazer(x, y); i++; } } };
  (an.escuro || []).forEach(p => poligono(p, 'rgba(5,7,24,.66)'));
  (an.claro || []).forEach(p => poligono(p, 'rgba(176,196,255,.42)'));
  (an.listras || []).forEach(([a0, b0, a1, b1], n) => {
    const larg = Math.max(3, w / 38), passos = 60, curva = (n % 2 ? 1 : -1) * w * .022;
    for (let s = 0; s <= passos; s++) {
      const u = s / passos, x = X(a0 + (a1 - a0) * u) + Math.sin(u * Math.PI) * curva, y = Y(b0 + (b1 - b0) * u), e = Math.round(larg * (1 - u) + .6);
      for (let i = 0; i < e; i++) ponto(x + i - e / 2, y, 'rgba(6,9,30,.8)');
    }
  });
  if (an.pintas) espalhar(an.pintas, (x, y) => { ponto(x, y, '#0c1030'); ponto(x + 1, y, '#0c1030'); ponto(x, y + 1, '#0c1030'); ponto(x + 1, y + 1, '#566bbd'); });
  if (an.rosetas) espalhar(an.rosetas, (x, y) => { [[0, -2], [1, -2], [-2, 0], [-2, 1], [3, 0], [3, 1], [0, 3], [1, 3]].forEach(([i, j]) => ponto(x + i, y + j, '#0c1030')); ponto(x, y, '#5f76c4'); });
  if (an.manchas) espalhar(an.manchas * 3, (x, y) => { const r = 2 + rnd() * w * .035; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.abs(i) + Math.abs(j) < r * 1.35) ponto(x + i, y + j, '#121740'); });
  if (an.espinhos) espalhar(an.espinhos, (x, y) => { for (let s = 0; s < 4; s++) ponto(x + s, y - s, s > 2 ? '#c7d9ff' : '#6a80cc'); });
  (an.l || []).forEach(p => { linha(p, '#0e1234', 1, 1); linha(p, '#7f97e0'); });
  (an.presas || []).forEach(p => { g.fillStyle = '#f3ecd2'; for (let i = 0; i + 3 < p.length; i += 2) { const n = 20; for (let s = 0; s <= n; s++) { const x = X(p[i] + (p[i + 2] - p[i]) * s / n) | 0, y = Y(p[i + 1] + (p[i + 3] - p[i + 1]) * s / n) | 0; g.fillRect(x, y, 2, i ? 1 : 2); } } });
  (an.o || []).forEach(([ox, oy]) => {
    const x = Math.round(X(ox)) - 1, y = Math.round(Y(oy)) - 1;
    g.fillStyle = '#0a0d26'; g.fillRect(x - 1, y - 1, 5, 5);
    g.fillStyle = '#ffe9a8'; g.fillRect(x, y, 3, 3);
    g.fillStyle = '#0a0d26'; g.fillRect(x + 1, y + 1, 2, 2);
    g.fillStyle = '#fff'; g.fillRect(x, y, 1, 1);
  });

  const hx = Math.round(X(an.h[0])), hy = Math.round(Y(an.h[1]));
  const espaco = dist[hy * W + hx];                   // meia espessura do corpo ali
  return cache[chave] = { c, W, H, h: [hx, hy], dentro: m(hx, hy), espaco, miniatura: espaco < 7 };
}

// luz quente do coração espalhada pelo corpo
const palco = quadro(LARG, 200), pg = palco.getContext('2d');
function corpoAceso(sp, cor, forca) {
  if (palco.width < sp.W || palco.height < sp.H) { palco.width = sp.W; palco.height = sp.H; }
  pg.globalCompositeOperation = 'source-over'; pg.clearRect(0, 0, palco.width, palco.height); pg.drawImage(sp.c, 0, 0);
  pg.globalCompositeOperation = 'source-atop';
  const [x, y] = sp.h, r = 30 + forca * 16, gr = pg.createRadialGradient(x, y, 2, x, y, r);
  gr.addColorStop(0, cor + (forca > .4 ? 'e6' : 'b0')); gr.addColorStop(.45, cor + '55'); gr.addColorStop(1, cor + '00');
  pg.fillStyle = gr; pg.fillRect(0, 0, palco.width, palco.height);
  return palco;
}

const CORACAO = ['..XXX...XXX..', '.X###X.X###X.', 'X#oo##X#####X', 'X#o#########X', 'X###########X', '.X#########X.', '..X#######X..', '...X#####X...', '....X###X....', '.....X#X.....', '......X......'];
const PEQUENO = ['.XX.XX.', 'X##X##X', 'X#o###X', '.X###X.', '..X#X..', '...X...'];
function coracao(g, x, y, forte, cor, pequeno) {
  const forma = pequeno ? PEQUENO : CORACAO, e = forte > .45 ? 1.3 : 1, w = forma[0].length, h = forma.length;
  forma.forEach((l, j) => [...l].forEach((v, i) => {
    if (v === '.') return;
    g.fillStyle = v === 'X' ? '#2a0f24' : v === 'o' ? '#fff3d6' : cor;
    g.fillRect(Math.round(x + (i - w / 2) * e), Math.round(y + (j - h / 2) * e), Math.ceil(e), Math.ceil(e));
  }));
}

// céu pintado uma vez: degradê em faixas pontilhadas
const ceu = (() => {
  const c = quadro(LARG, ALT), g = c.getContext('2d'), img = g.createImageData(LARG, ALT);
  const cores = [[6, 9, 28], [11, 15, 43], [20, 26, 66], [38, 37, 90], [66, 49, 108], [108, 66, 120], [40, 40, 92], [22, 28, 70]], ate = [0, 90, 170, 240, 295, 335, 390, 480];
  for (let y = 0; y < ALT; y++) for (let x = 0; x < LARG; x++) {
    let i = 0; while (y > ate[i + 1]) i++;
    const t = (y - ate[i]) / (ate[i + 1] - ate[i] || 1), p = Math.floor(t * 8) + (t * 8 % 1 > BAYER[(y & 3) * 4 + (x & 3)] + .5);
    img.data.set([...cores[i].map((v, k) => v + (cores[i + 1][k] - v) * p / 8), 255], (y * LARG + x) * 4);
  }
  g.putImageData(img, 0, 0);
  return c;
})();
const r = sorte(7);
const estrelas = Array.from({ length: 110 }, () => [r() * LARG | 0, r() * 290 | 0, r() * 6, r() > .93]);

function cenario(g, t, chao, mar, lua) {
  g.drawImage(ceu, 0, 0);
  for (const [x, y, f, grande] of estrelas) {
    g.globalAlpha = .3 + .6 * Math.abs(Math.sin(t * .7 + f)); g.fillStyle = '#eef2ff'; g.fillRect(x, y, 1, 1);
    if (grande) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); }
  }
  g.globalAlpha = 1;
  if (lua) {
    for (const [raio, a] of [[30, .06], [22, .09], [17, .14]]) { g.globalAlpha = a; g.fillStyle = '#b9c8ff'; g.beginPath(); g.arc(30, 222, raio, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    for (let y = -13; y <= 13; y++) for (let x = -13; x <= 13; x++) if (x * x + y * y <= 170 && (x - 6) ** 2 + (y + 4) ** 2 > 140) { g.fillStyle = x < -8 ? '#fff9da' : '#f1e6b4'; g.fillRect(30 + x, 222 + y, 1, 1); }
  }
  const colina = (base, amp, passo, fase, cheio, luz) => {
    for (let x = 0; x < LARG; x++) {
      const y = base + Math.round(Math.sin(x / passo + fase) * amp);
      g.fillStyle = cheio; g.fillRect(x, y, 1, ALT - y); g.fillStyle = luz; g.fillRect(x, y, 1, 1);
    }
  };
  if (mar) {
    const topo = chao - mar;
    g.globalAlpha = .92; g.fillStyle = '#10345f'; g.fillRect(0, topo, LARG, ALT - topo); g.globalAlpha = 1;
    for (let k = 1; k < 5; k++) { g.fillStyle = `rgba(4,10,32,${k * .09})`; g.fillRect(0, topo + k * mar / 3, LARG, ALT); }
    for (let x = 0; x < LARG; x++) { const y = topo + Math.round(Math.sin(x / 17 + t * 2) * 2); g.fillStyle = '#7fd3ff'; g.fillRect(x, y, 1, 1); g.fillStyle = '#245b8c'; g.fillRect(x, y + 1, 1, 2); }
    for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(160,215,255,.35)'; g.fillRect((i * 61 + 13) % LARG, chao + 20 - ((t * 9 + i * 37) % (mar + 10)), 2, 2); }
  } else {
    colina(chao - 14, 9, 33, 1, '#2b2a68', '#4d4b96');
    colina(chao - 3, 4, 52, 2.4, '#1e2458', '#8ea6ee');   // o morro onde o bicho pisa
    colina(chao + 34, 7, 41, 0, '#151b45', '#38448a');
  }
}
if (typeof module !== 'undefined') module.exports = {};
