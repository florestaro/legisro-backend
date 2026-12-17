// A Praça Escola com o visual novo: a mesma cidade, desenhada em 3D de verdade (WebGL, com a biblioteca Three.js em
// app/js/vendor), no inverno: telhados com neve, janelas, pinheiros, o trem na estação, carros passando e neve caindo.
//
// Fica por trás da Praça em 3D (isométrica, app/js/praca-iso.js) e não muda nada do jogo: os bonecos, os nomes, os
// eventos e os cliques continuam sendo os da isométrica. A câmera daqui copia, a cada quadro, a transformação do
// mapa (o "mundo" da isométrica: zoom, posição e giro); assim o desenho 3D fica embaixo de cada boneco e de cada nome,
// mesmo durante o movimento suave da câmera. Os desenhos da isométrica continuam na tela, invisíveis, só para os
// cliques nos prédios.
//
// Unidades: 1 = um quadrinho do mapa (x = coluna, z = linha, y = altura). Por dentro, a cidade é montada em metros
// (um quadrinho = 3 m) e encolhida para quadrinhos no fim.
window.CE = window.CE || {};

(function () {
  const HZ = Math.sin(Math.PI / 3);   // a mesma câmera da isométrica: um quadrinho de altura = 0,866 na tela
  const MT = 3;                       // metros por quadrinho

  let pode = null;
  function suportado() {
    if (pode !== null) return pode;
    if (!window.THREE) return (pode = false);
    try { const c = document.createElement('canvas'); pode = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { pode = false; }
    return pode;
  }

  function criar(opcoes) {
    const THREE = window.THREE;
    const M = opcoes.mapa, PX = opcoes.T || M.T || 40, mapaEl = opcoes.mapaEl, mundoEl = opcoes.mundoEl;
    const emObra = typeof opcoes.emObra === 'function' ? opcoes.emObra : () => false;
    const MW = M.W, MH = M.H;
    let seed = 20261217;
    const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const pick = (a) => a[rnd() * a.length | 0];
    const C = (h) => new THREE.Color(h);
    const tc = (v) => (v + 0.5) * MT;
    THREE.ColorManagement.legacyMode = false;

    // ---------- geometria mesclada (vários prédios num desenho só) ----------
    class Geo {
      constructor(ao) { this.p = []; this.n = []; this.u = []; this.c = []; this.ao = ao; }
      tri(a, b, c, ua, ub, uc, col, h) {
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        if (h && nx * h[0] + ny * h[1] + nz * h[2] < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; nx = -nx; ny = -ny; nz = -nz; }
        const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        for (const [q, uv] of [[a, ua], [b, ub], [c, uc]]) {
          this.p.push(q[0], q[1], q[2]); this.n.push(nx, ny, nz); this.u.push(uv[0], uv[1]);
          const f = this.ao ? 0.55 + 0.45 * Math.min(1, q[1] / 5) : 1;
          this.c.push(col.r * f, col.g * f, col.b * f);
        }
      }
      quad(a, b, c, d, ua, ub, uc, ud, col, h) { this.tri(a, b, c, ua, ub, uc, col, h); this.tri(a, c, d, ua, uc, ud, col, h); }
      geometria() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
        g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
        return g;
      }
      mesh(mat, sombra = true) { const m = new THREE.Mesh(this.geometria(), mat); m.castShadow = sombra; m.receiveShadow = true; return m; }
    }
    const Z = [0, 0];
    const X = (cx, cz, a) => { const c = Math.cos(a), s = Math.sin(a); return (x, y, z) => [cx + x * c + z * s, y, cz - x * s + z * c]; };
    const ID = X(0, 0, 0);
    function box(g, t, r, x0, x1, y0, y1, z0, z1, col, uvf, topCol) {
      const U = uvf || (() => Z);
      const faces = [[[x0, z0], [x1, z0], [0, -1], x1 - x0], [[x1, z1], [x0, z1], [0, 1], x1 - x0], [[x0, z1], [x0, z0], [-1, 0], z1 - z0], [[x1, z0], [x1, z1], [1, 0], z1 - z0]];
      for (const [[ax, az], [bx, bz], [hx, hz], L] of faces)
        g.quad(t(ax, y0, az), t(bx, y0, bz), t(bx, y1, bz), t(ax, y1, az), U(0, y0, L), U(L, y0, L), U(L, y1, L), U(0, y1, L), col, r(hx, 0, hz));
      if (topCol) g.quad(t(x0, y1, z0), t(x1, y1, z0), t(x1, y1, z1), t(x0, y1, z1), Z, Z, Z, Z, topCol, [0, 1, 0]);
    }

    // ---------- texturas (desenhadas aqui mesmo, sem arquivos) ----------
    const tela2d = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return [c, c.getContext('2d')]; };
    const textura = (c) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; };
    const N = 256, CEL = N / 4;
    const [fc, fx] = tela2d(N), [ec, ex] = tela2d(N), [mc, mx] = tela2d(N);
    fx.fillStyle = '#fff'; fx.fillRect(0, 0, N, N); ex.fillStyle = '#000'; ex.fillRect(0, 0, N, N); mx.fillStyle = '#fff'; mx.fillRect(0, 0, N, N);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const X0 = i * CEL, Y0 = j * CEL;
      fx.fillStyle = '#e6e0d6'; fx.fillRect(X0, Y0 + CEL - 3, CEL, 3);
      const ww = CEL * 0.4, wh = CEL * 0.56, wx = X0 + (CEL - ww) / 2, wy = Y0 + CEL * 0.17;
      if (rnd() < 0.3) {
        fx.fillStyle = pick(['#5d7a66', '#5a7391', '#8b5b4b', '#7d8f97']);
        fx.fillRect(wx - ww * 0.44, wy, ww * 0.38, wh); fx.fillRect(wx + ww * 1.06, wy, ww * 0.38, wh);
        mx.fillStyle = '#000'; mx.fillRect(wx - ww * 0.44, wy, ww * 0.38, wh); mx.fillRect(wx + ww * 1.06, wy, ww * 0.38, wh);
      }
      fx.fillStyle = '#c9c2b7'; fx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
      const gr = fx.createLinearGradient(0, wy, 0, wy + wh); gr.addColorStop(0, '#a9bacb'); gr.addColorStop(1, '#2f3b48');
      fx.fillStyle = gr; fx.fillRect(wx, wy, ww, wh);
      fx.fillStyle = '#ebe6de'; fx.fillRect(wx + ww / 2 - 1, wy, 2, wh); fx.fillRect(wx, wy + wh * 0.36, ww, 2);
      fx.fillStyle = '#f4f6f9'; fx.fillRect(wx - 4, wy + wh + 2, ww + 8, 4);
      mx.fillStyle = '#000'; mx.fillRect(wx - 3, wy - 3, ww + 6, wh + 9);
      if (rnd() < 0.45) { ex.fillStyle = rnd() < 0.5 ? '#ffc777' : '#ffe1a8'; ex.fillRect(wx, wy, ww, wh); }
    }
    const facMap = textura(fc), facEmi = textura(ec), facMask = new THREE.CanvasTexture(mc);
    facMask.wrapS = facMask.wrapT = THREE.RepeatWrapping;
    const [rc, rx] = tela2d(256);
    rx.fillStyle = '#b4bbc4'; rx.fillRect(0, 0, 256, 256);
    for (const u of [0.2, 0.34, 0.66, 0.8]) { rx.fillStyle = 'rgba(80,90,104,.4)'; rx.fillRect(u * 256 - 8, 0, 16, 256); }
    rx.fillStyle = 'rgba(255,255,255,.55)'; for (let v = 0; v < 256; v += 64) rx.fillRect(125, v, 6, 32);
    for (let k = 0; k < 900; k++) { rx.fillStyle = `rgba(255,255,255,${rnd() * 0.45})`; rx.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 2 + rnd() * 5); }
    const eg = rx.createLinearGradient(0, 0, 256, 0);
    eg.addColorStop(0, '#fff'); eg.addColorStop(0.1, 'rgba(255,255,255,0)'); eg.addColorStop(0.9, 'rgba(255,255,255,0)'); eg.addColorStop(1, '#fff');
    rx.fillStyle = eg; rx.fillRect(0, 0, 256, 256);
    const roadMap = textura(rc);

    // ---------- tela, cena, luz ----------
    const canvas = document.createElement('canvas');
    canvas.className = 'pr-neve';
    canvas.setAttribute('aria-hidden', 'true');
    mapaEl.prepend(canvas);
    const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    R.outputEncoding = THREE.sRGBEncoding;
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.setClearColor('#e8edf3');
    const S = new THREE.Scene();
    const raiz = new THREE.Group(); raiz.scale.setScalar(1 / MT); S.add(raiz);
    const cam = new THREE.Camera(); cam.matrixAutoUpdate = false;

    S.add(new THREE.HemisphereLight('#dbe6f3', '#efe8dc', 1.05));
    const sol = new THREE.DirectionalLight('#ffe8cc', 2.1);
    sol.position.set(MW / 2 - 37, 40, MH / 2 + 23); sol.target.position.set(MW / 2, 0, MH / 2);
    sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
    Object.assign(sol.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 140 });
    sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.04;
    S.add(sol, sol.target);

    const wallMat = new THREE.MeshLambertMaterial({ map: facMap, vertexColors: true, emissive: C('#ffb860'), emissiveMap: facEmi, emissiveIntensity: 0 });
    wallMat.onBeforeCompile = (s) => {
      s.uniforms.tMask = { value: facMask };
      s.fragmentShader = 'uniform sampler2D tMask;\n' + s.fragmentShader.replace('#include <color_fragment>',
        'float wm = texture2D(tMask, vUv).r; diffuseColor.rgb *= mix(vec3(dot(vColor, vec3(.33))*1.15), vColor, wm);');
    };
    const roofMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const SNOW = C('#f4f7fb'), BRICK = C('#8a4b3c');
    const mats = {};
    const mat = (c) => mats[c] || (mats[c] = new THREE.MeshLambertMaterial({ color: c }));
    const BOX = (w, h, d) => new THREE.BoxGeometry(w, h, d), CYL = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n || 10);
    function add(pai, geo, col, x, y, z) { const m = new THREE.Mesh(geo, mat(col)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; pai.add(m); return m; }

    // ---------- o chão: a grade do mapa, estendida para os lados (ruas, trilho e rio continuam) ----------
    const LETRA = { grama: 'g', calcada: 'c', rua: 'r', praca: 'p', terra: 't', horta: 'h', lote: 'l', plataforma: 'f', trilho: 'k', areia: 'a', agua: 'w', pier: 'i' };
    const EXT = { x0: -40, x1: MW + 40, y0: -26, y1: MH + 20 };
    const chao = (x, y) => LETRA[M.chao[y][x]] || 'g';
    function tipo(x, y) {
      if (x >= 0 && x < MW && y >= 0 && y < MH) return chao(x, y);
      if (y >= MH && y < MH + 7) return 'w';
      if (y === MH + 7) return 'a';
      if ((y >= 4 && y <= 7) || (y >= 18 && y <= 21) || (y >= 25 && y < MH)) {
        const t = chao(x < 0 ? 0 : MW - 1, y);
        return t === 'r' ? 'r' : (y === 7 || y === 18 ? 'c' : t);
      }
      return 'g';
    }
    const HT = { g: 0, c: 0.18, r: 0.05, p: 0.12, t: 0.04, h: 0.06, l: 0.05, f: 0.6, k: 0.1, a: 0.03, w: -0.45, i: 0.5 };
    const COLS = { g: '#f2f5f9', c: '#dfe3e8', t: '#e3d9cc', l: '#e6d8b6', f: '#cdc6bb', k: '#a3a09a', a: '#efe6d2', w: '#7fa9c6', i: '#8d6d50' };
    {
      const GR = new Geo(false), RD = new Geo(false);
      for (let y = EXT.y0; y < EXT.y1; y++) for (let x = EXT.x0; x < EXT.x1; x++) {
        const t = tipo(x, y), h = HT[t], x0 = x * MT, x1 = x0 + MT, z0 = y * MT, z1 = z0 + MT;
        if (t === 'r') {
          const horiz = y < 7 || y > 18 || x < 9 || (x > 10 && x < 25) || x > 26;
          const base = horiz ? (y <= 6 ? 5 : 19) * MT : (x <= 10 ? 9 : 25) * MT;
          const uv = (px, pz) => (horiz ? [(pz - base) / 6, px / 12] : [(px - base) / 6, pz / 12]);
          RD.quad([x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1], uv(x0, z0), uv(x1, z0), uv(x1, z1), uv(x0, z1), C('#fff'), [0, 1, 0]);
          continue;
        }
        const col = C(t === 'p' ? ((x + y) % 2 ? '#d5dae0' : '#dde1e6') : t === 'h' ? (x % 2 ? '#7b5c45' : '#eef1f5') : COLS[t]);
        if (t === 'g') col.offsetHSL(0, 0, (rnd() - 0.5) * 0.02);
        GR.quad([x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1], Z, Z, Z, Z, col, [0, 1, 0]);
        for (const [dx, dy, ax, az, bx, bz] of [[0, -1, x0, z0, x1, z0], [0, 1, x0, z1, x1, z1], [-1, 0, x0, z0, x0, z1], [1, 0, x1, z0, x1, z1]]) {
          const nh = HT[tipo(x + dx, y + dy)] ?? 0;
          if (nh < h - 0.01) GR.quad([ax, nh, az], [bx, nh, bz], [bx, h, bz], [ax, h, az], Z, Z, Z, Z, C(t === 'c' ? '#c5cad1' : t === 'a' ? '#d8cdb5' : '#b9b2a6'), [dx, 0, dy]);
        }
      }
      raiz.add(GR.mesh(new THREE.MeshLambertMaterial({ vertexColors: true }), false));
      raiz.add(RD.mesh(new THREE.MeshLambertMaterial({ map: roadMap }), false));
    }

    // ---------- prédios (cada um no seu grupo: some e volta quando entra em obra ou acende) ----------
    const grupos = {};
    function gable(RF, W, t, r, w, d, h, col, roofCol) {
      const rh = Math.min(d * 0.42, 5.5), o = 0.45, Wx = w / 2 + o, Dz = d / 2 + o, k = rh / (d / 2), ye = h - o * k, yr = h + rh, th = 0.38;
      for (const sz of [-1, 1]) {
        RF.quad(t(-Wx, ye, sz * Dz), t(Wx, ye, sz * Dz), t(Wx, yr, 0), t(-Wx, yr, 0), Z, Z, Z, Z, SNOW, r(0, 1, sz));
        RF.quad(t(-Wx, ye - th, sz * Dz), t(Wx, ye - th, sz * Dz), t(Wx, ye, sz * Dz), t(-Wx, ye, sz * Dz), Z, Z, Z, Z, roofCol, r(0, 0, sz));
        RF.quad(t(-Wx, ye - th, sz * Dz), t(Wx, ye - th, sz * Dz), t(Wx, yr - th, 0), t(-Wx, yr - th, 0), Z, Z, Z, Z, roofCol.clone().multiplyScalar(0.6), r(0, -1, 0));
        for (const sx of [-1, 1]) RF.quad(t(sx * Wx, ye - th, sz * Dz), t(sx * Wx, ye, sz * Dz), t(sx * Wx, yr, 0), t(sx * Wx, yr - th, 0), Z, Z, Z, Z, roofCol, r(sx, 0, 0));
      }
      for (const sx of [-1, 1]) W.tri(t(sx * w / 2, h, -d / 2), t(sx * w / 2, h, d / 2), t(sx * w / 2, yr - th, 0), [0.01, 0.01], [0.01, 0.01], [0.01, 0.01], col, r(sx, 0, 0));
      return yr;
    }
    function montarPredio(L) {
      if (grupos[L.id]) { raiz.remove(grupos[L.id]); grupos[L.id].traverse((o) => o.geometry && o.geometry.dispose()); }
      const g = new THREE.Group(); grupos[L.id] = g; raiz.add(g);
      const [x, y, w, h] = L.r, cx = (x + w / 2) * MT, cz = (y + h / 2) * MT;
      const bw = w * MT - 0.5, bd = h * MT - 0.5;
      if (emObra(L.id)) {
        // a obra: tapume, andaime e uma pilha de tijolos
        const O = new Geo(true);
        box(O, ID, ID, cx - bw / 2, cx + bw / 2, 0, 1.6, cz - bd / 2, cz + bd / 2, C('#d9cfb9'), null, C('#cbbf9f'));
        for (let k = 0; k <= 4; k++) box(O, ID, ID, cx - bw / 2 + k * bw / 4 - 0.1, cx - bw / 2 + k * bw / 4 + 0.1, 0, 3.6, cz + bd / 2 - 0.2, cz + bd / 2, C('#8a6a4a'));
        box(O, ID, ID, cx - bw / 2, cx + bw / 2, 3.2, 3.4, cz + bd / 2 - 0.3, cz + bd / 2 + 0.1, C('#8a6a4a'), null, SNOW);
        box(O, ID, ID, cx - 0.8, cx + 0.8, 0, 0.8, cz + bd / 2 + 0.4, cz + bd / 2 + 1.4, C('#b5573f'), null, SNOW);
        g.add(O.mesh(roofMat));
        return;
      }
      const W = new Geo(true), RF = new Geo(true);
      const col = C(L.parede || '#F4E4C1'), roofCol = C(L.telhado || '#C8653A'), H = M.alturaDe(L) * MT + 0.3;
      const along = bw >= bd, a = along ? 0 : Math.PI / 2, t = X(cx, cz, a), r = X(0, 0, a);
      const rw = along ? bw : bd, rd = along ? bd : bw;
      const uo = (rnd() * 4 | 0) / 4;
      box(W, ID, ID, cx - bw / 2, cx + bw / 2, 0, H, cz - bd / 2, cz + bd / 2, col, (s, yy, Ln) => [uo + s / (Ln / Math.max(1, Math.round(Ln / 3.2))) / 4, (yy - 0.3) / 3 / 4]);
      let top = gable(RF, W, t, r, rw, rd, H, col, roofCol);
      if (L.casa) box(RF, t, r, rw * 0.25 - 0.5, rw * 0.25 + 0.5, H, top + 0.6, -rd * 0.2 - 0.5, -rd * 0.2 + 0.5, BRICK, null, SNOW);
      const fz = cz + bd / 2 + 0.04;
      for (const px of L.portas || []) {
        const dxp = (px + 0.5) * MT;
        W.quad([dxp - 0.75, 0.2, fz], [dxp + 0.75, 0.2, fz], [dxp + 0.75, 2.5, fz], [dxp - 0.75, 2.5, fz], [0.01, 0.01], [0.01, 0.01], [0.01, 0.01], [0.01, 0.01], roofCol.clone().multiplyScalar(0.55), [0, 0, 1]);
        box(RF, ID, ID, dxp - 1.2, dxp + 1.2, 2.6, 2.8, fz - 0.1, fz + 1, roofCol, null, SNOW);
      }
      if (L.faixa) { const yf = Math.min(H - 0.4, 3); box(RF, ID, ID, cx - bw / 2 + 0.3, cx + bw / 2 - 0.3, yf, yf + 0.55, fz - 0.05, fz + 0.12, C(L.faixa)); }
      if (L.colunas) {
        for (let k = 0; k < 6; k++) { const xc = cx - bw / 2 + 1 + k * (bw - 2) / 5; box(RF, ID, ID, xc - 0.3, xc + 0.3, 0.2, H - 0.3, fz + 0.6, fz + 1.2, C('#f7f4ee')); }
        box(RF, ID, ID, cx - bw / 2 + 0.5, cx + bw / 2 - 0.5, H - 0.4, H + 0.2, fz - 0.1, fz + 1.5, C('#f7f4ee'), null, SNOW);
      }
      if (L.cruz) { box(RF, ID, ID, cx - 0.3, cx + 0.3, H - 2.4, H - 0.6, fz, fz + 0.12, C('#d63b30')); box(RF, ID, ID, cx - 0.9, cx + 0.9, H - 1.8, H - 1.2, fz, fz + 0.12, C('#d63b30')); }
      if (L.id === 'escola') {
        const th = H + 6;
        box(W, ID, ID, cx - 2.2, cx + 2.2, 0, th, cz - 2.2, cz + 2.2, col, (s, yy) => [s / 3 / 4, (yy - 0.3) / 3 / 4]);
        const tp = [cx, th + 6, cz];
        for (const [ax, az, bx, bz, hx, hz] of [[-2.5, -2.5, 2.5, -2.5, 0, -1], [2.5, -2.5, 2.5, 2.5, 1, 0], [2.5, 2.5, -2.5, 2.5, 0, 1], [-2.5, 2.5, -2.5, -2.5, -1, 0]])
          RF.tri([cx + ax, th, cz + az], [cx + bx, th, cz + bz], tp, Z, Z, Z, roofCol, [hx, 0.3, hz]);
        top = th + 6;
      }
      g.add(W.mesh(wallMat), RF.mesh(roofMat));
    }
    for (const L of M.LUGARES) if (L.telhado || L.casa) montarPredio(L);

    // ---------- a praça e as áreas ----------
    const ob = (id) => M.porLugar[id];
    const fixo = new THREE.Group(); raiz.add(fixo);
    { const [x, y, w, h] = ob('coreto').r, cx = (x + w / 2) * MT, cz = (y + h / 2) * MT;
      add(fixo, CYL(4.4, 4.7, 0.7, 8), '#e9e5de', cx, 0.45, cz);
      for (let k = 0; k < 8; k++) add(fixo, CYL(0.13, 0.13, 3.1, 6), '#f4f1ec', cx + Math.cos(k * 0.785) * 3.9, 2.3, cz + Math.sin(k * 0.785) * 3.9);
      add(fixo, CYL(4.7, 4.7, 0.4, 8), '#5a6f62', cx, 3.95, cz);
      add(fixo, new THREE.ConeGeometry(4.9, 2.6, 8), '#f5f8fb', cx, 5.45, cz);
      add(fixo, new THREE.SphereGeometry(0.32, 8, 6), '#c9a55a', cx, 6.9, cz); }
    { const [x, y, w, h] = ob('fonte').r, cx = (x + w / 2) * MT, cz = (y + h / 2) * MT;
      add(fixo, CYL(2.7, 2.8, 0.7, 20), '#c9ccd1', cx, 0.45, cz); add(fixo, CYL(2.4, 2.4, 0.1, 20), '#bcd6e6', cx, 0.78, cz);
      add(fixo, CYL(0.3, 0.4, 1.8, 10), '#c9ccd1', cx, 1.6, cz); add(fixo, CYL(1, 0.5, 0.35, 14), '#c9ccd1', cx, 2.5, cz); add(fixo, CYL(0.95, 0.95, 0.06, 14), '#f4f7fb', cx, 2.7, cz); }
    for (const [x, y] of M.BANCOS || []) { const cx = (x + 1) * MT, cz = tc(y); add(fixo, BOX(3.2, 0.14, 0.7), '#7b5a3f', cx, 0.62, cz); add(fixo, BOX(3.2, 0.06, 0.72), '#f4f7fb', cx, 0.72, cz); add(fixo, BOX(3.2, 0.6, 0.1), '#7b5a3f', cx, 1, cz - 0.32); for (const s of [-1.3, 1.3]) add(fixo, BOX(0.12, 0.55, 0.6), '#2b2f36', cx + s, 0.35, cz); }
    for (const id of ['mesa-velha', 'mesa-domino']) if (ob(id)) { const [x, y] = ob(id).r, cx = tc(x), cz = tc(y); add(fixo, CYL(0.7, 0.7, 0.1, 14), '#d7d1c6', cx, 0.95, cz); add(fixo, CYL(0.12, 0.2, 0.85, 8), '#9a948a', cx, 0.5, cz); for (const s of [-1.1, 1.1]) add(fixo, CYL(0.3, 0.3, 0.5, 10), '#9a948a', cx + s, 0.35, cz); }
    if (ob('mural')) { const [x, y] = ob('mural').r, cx = (x + 1) * MT, cz = tc(y); add(fixo, BOX(4.6, 2, 0.15), '#8b6b4f', cx, 1.8, cz); add(fixo, BOX(4.6, 0.08, 0.4), '#f4f7fb', cx, 2.85, cz); ['#ffd84d', '#9fd3ff', '#ff9fb2', '#b6f0a0', '#ffffff'].forEach((c, k) => add(fixo, BOX(0.65, 0.55, 0.04), c, cx - 1.7 + k * 0.85, 1.7 + (k % 2) * 0.4, cz + 0.1)); for (const s of [-2.1, 2.1]) add(fixo, BOX(0.15, 1.3, 0.15), '#5a4536', cx + s, 0.65, cz); }
    if (ob('lixeira')) { const [x, y] = ob('lixeira').r; add(fixo, CYL(0.4, 0.34, 1, 12), '#6c757d', tc(x), 0.65, tc(y)); }
    for (const o of M.OBJETOS) if (o.coleta) { add(fixo, BOX(0.8, 1.1, 0.8), o.cor, tc(o.r[0]), 0.7, tc(o.r[1])); add(fixo, BOX(0.85, 0.1, 0.85), '#f4f7fb', tc(o.r[0]), 1.3, tc(o.r[1])); }
    // a feira e a horta: aparecem quando estão prontas (somem em obra)
    function montarFeira() {
      if (grupos.feira) raiz.remove(grupos.feira);
      const g = new THREE.Group(); grupos.feira = g; raiz.add(g);
      if (emObra('feira')) return;
      for (const [x, y, c] of M.BARRACAS || []) {
        const cx = tc(x), cz = tc(y);
        add(g, BOX(2.4, 0.9, 1.4), '#b08a62', cx, 0.5, cz);
        for (const [a, b] of [[-1.2, -0.8], [1.2, -0.8], [-1.2, 0.8], [1.2, 0.8]]) add(g, CYL(0.06, 0.06, 2.4, 6), '#5a4536', cx + a, 1.2, cz + b);
        add(g, BOX(2.8, 0.25, 2), c, cx, 2.45, cz); add(g, BOX(2.8, 0.1, 2), '#f4f7fb', cx, 2.62, cz);
        for (let k = 0; k < 4; k++) add(g, new THREE.SphereGeometry(0.18, 8, 6), ['#e74c3c', '#f39c12', '#27ae60', '#f1c40f'][k], cx - 0.8 + k * 0.5, 1.05, cz);
      }
    }
    function montarHorta() {
      if (grupos.horta) raiz.remove(grupos.horta);
      const g = new THREE.Group(); grupos.horta = g; raiz.add(g);
      if (emObra('horta')) return;
      const [hx, hy, hw, hh] = ob('horta').r, plantas = [];
      for (let y = hy; y < hy + hh; y++) for (let x = hx; x < hx + hw; x++) if (x % 2) for (let k = 0; k < 6; k++) plantas.push([x * MT + 0.5 + rnd() * 2, y * MT + 0.3 + k * 0.45]);
      const pm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.32, 7, 5), mat('#3f8f4a'), plantas.length);
      const m4 = new THREE.Matrix4(); plantas.forEach(([x, z], k) => { m4.makeTranslation(x, 0.3, z); pm.setMatrixAt(k, m4); }); pm.castShadow = true; g.add(pm);
    }
    montarFeira(); montarHorta();
    if (ob('lote')) { const [x, y, w, h] = ob('lote').r, x0 = x * MT, x1 = (x + w) * MT, z0 = y * MT, z1 = (y + h) * MT;
      for (let px = x0; px <= x1; px += 1.5) for (const pz of [z0 + 0.2, z1 - 0.2]) add(fixo, BOX(0.1, 1.1, 0.1), '#e8a23a', px, 0.6, pz);
      for (const pz of [z0 + 0.2, z1 - 0.2]) add(fixo, BOX(x1 - x0, 0.1, 0.06), '#e8a23a', (x0 + x1) / 2, 0.95, pz);
      add(fixo, new THREE.ConeGeometry(2.6, 2, 12), '#e2cf9f', x0 + 4, 1, z0 + 4); add(fixo, new THREE.ConeGeometry(1.2, 0.6, 12), '#f4f7fb', x0 + 4, 1.75, z0 + 4);
      add(fixo, new THREE.ConeGeometry(0.3, 0.8, 10), '#f06a1f', x1 - 2, 0.45, z1 - 2); add(fixo, BOX(2, 1, 1.2), '#c9a14a', x1 - 3.5, 0.55, z0 + 3); }
    { // o trilho e o trem parado na estação
      const z = tc(25), RL = new Geo(false), x0 = EXT.x0 * MT, x1 = EXT.x1 * MT;
      for (const s of [-0.72, 0.72]) box(RL, ID, ID, x0, x1, 0.1, 0.32, z + s - 0.06, z + s + 0.06, C('#5d5f63'), null, C('#9aa0a6'));
      fixo.add(RL.mesh(new THREE.MeshLambertMaterial({ vertexColors: true }), false));
      const n = Math.floor((x1 - x0) / 0.9), sm = new THREE.InstancedMesh(BOX(0.25, 0.12, 2.1), mat('#5a4536'), n), m4 = new THREE.Matrix4();
      for (let k = 0; k < n; k++) { m4.makeTranslation(x0 + k * 0.9, 0.14, z); sm.setMatrixAt(k, m4); }
      fixo.add(sm);
      const lx = tc(21);
      add(fixo, BOX(6.5, 1, 2.2), '#2b2b2b', lx, 0.95, z);
      add(fixo, CYL(0.95, 0.95, 4.2, 14), '#7a2e26', lx + 0.6, 2.1, z).rotation.z = Math.PI / 2;
      add(fixo, BOX(2.2, 2.6, 2.3), '#7a2e26', lx - 2, 2.4, z); add(fixo, BOX(2.5, 0.2, 2.6), '#f4f7fb', lx - 2, 3.8, z);
      add(fixo, CYL(0.3, 0.4, 1.3, 10), '#2b2b2b', lx + 2.1, 3.3, z); add(fixo, CYL(0.42, 0.42, 0.15, 10), '#f4f7fb', lx + 2.1, 4, z);
      for (const wx of [-2.4, -0.8, 0.8, 2.4]) for (const s of [-1.15, 1.15]) add(fixo, CYL(0.55, 0.55, 0.2, 14), '#1d1d1d', lx + wx, 0.6, z + s).rotation.x = Math.PI / 2;
      add(fixo, BOX(6, 2.2, 2.2), '#a8743f', lx - 7.5, 1.9, z); add(fixo, BOX(6.2, 0.2, 2.4), '#f4f7fb', lx - 7.5, 3.1, z);
    }

    // ---------- árvores ----------
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), sc3 = new THREE.Vector3();
    function juntar(partes) {
      const g = new Geo(false);
      for (const [geo, col, y] of partes) {
        const p = geo.toNonIndexed().attributes.position.array;
        for (let k = 0; k < p.length; k += 9) g.tri([p[k], p[k + 1] + y, p[k + 2]], [p[k + 3], p[k + 4] + y, p[k + 5]], [p[k + 6], p[k + 7] + y, p[k + 8]], Z, Z, Z, C(col), null);
      }
      const geo = g.geometria(); geo.computeVertexNormals(); return geo;
    }
    const pinheiro = juntar([
      [CYL(0.25, 0.32, 1.4, 5), '#5a4536', 0.7],
      [new THREE.ConeGeometry(2.3, 3.4, 7), '#2e4a3c', 2.9], [new THREE.ConeGeometry(2.35, 1.5, 7), '#f2f5f9', 3.7],
      [new THREE.ConeGeometry(1.75, 3, 7), '#2b4538', 4.9], [new THREE.ConeGeometry(1.75, 1.3, 7), '#f2f5f9', 5.7],
      [new THREE.ConeGeometry(1.2, 2.6, 7), '#2a4336', 6.8], [new THREE.ConeGeometry(1, 1.5, 7), '#f2f5f9', 7.5]]);
    const arvores = [];   // [x, z, escala, chave do mapa ou null]
    for (const [x, y] of M.ARVORES || []) arvores.push([tc(x), tc(y), 0.75 + rnd() * 0.2, `${x},${y}`]);
    for (let y = EXT.y0; y < EXT.y1; y++) for (let x = EXT.x0; x < EXT.x1; x++) {
      if ((x >= -1 && x <= MW && y >= -1 && y <= MH + 8) || tipo(x, y) !== 'g' || tipo(x, y - 1) !== 'g' || tipo(x, y + 1) !== 'g') continue;
      const d = Math.max(x < 0 ? -x : x >= MW ? x - MW : 0, y < 0 ? -y : y > MH ? y - MH - 8 : 0);
      if (rnd() < Math.min(0.85, 0.25 + d * 0.05)) arvores.push([tc(x) + (rnd() - 0.5) * 2, tc(y) + (rnd() - 0.5) * 2, 0.8 + rnd() * 0.6, null]);
    }
    const pinheiros = new THREE.InstancedMesh(pinheiro, new THREE.MeshLambertMaterial({ vertexColors: true }), arvores.length);
    const matrizArvore = arvores.map(([x, z, s]) => { q.setFromAxisAngle(v3.set(0, 1, 0), rnd() * 6); return new THREE.Matrix4().compose(v3.set(x, 0, z), q, sc3.set(s, s * (0.9 + rnd() * 0.3), s)); });
    const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
    const caidas = new Set();
    function posArvores() { arvores.forEach((a, k) => pinheiros.setMatrixAt(k, a[3] && caidas.has(a[3]) ? ZERO : matrizArvore[k])); pinheiros.instanceMatrix.needsUpdate = true; }
    posArvores();
    pinheiros.castShadow = pinheiros.receiveShadow = true; raiz.add(pinheiros);
    const especiais = {};  // ipês e palmeiras: um grupo por árvore (some quando cai)
    for (const [x, y, cor] of M.IPES || []) {
      const g = new THREE.Group(), cx = tc(x), cz = tc(y), c = cor === 'amarelo' ? '#f2c230' : '#8e44ad';
      add(g, CYL(0.22, 0.32, 3, 7), '#5a4536', cx, 1.5, cz);
      for (const [a, b, h, r] of [[0, 0, 4, 1.7], [0.9, 0.4, 3.6, 1.2], [-0.8, -0.5, 3.7, 1.2], [0.2, -0.9, 4.4, 1.1]]) { add(g, new THREE.SphereGeometry(r, 9, 7), c, cx + a, h, cz + b); add(g, new THREE.SphereGeometry(r * 0.7, 9, 5, 0, 6.29, 0, 1.2), '#f4f7fb', cx + a, h + r * 0.35, cz + b); }
      fixo.add(g); especiais[`${x},${y}`] = g;
    }
    for (const [x, y] of M.PALMEIRAS || []) {
      const g = new THREE.Group(), cx = tc(x), cz = tc(y);
      for (let k = 0; k < 6; k++) add(g, CYL(0.2 - k * 0.015, 0.22 - k * 0.015, 1, 7), '#8a6a4a', cx + k * k * 0.02, 0.5 + k, cz);
      for (let k = 0; k < 7; k++) { const f = add(g, BOX(0.5, 0.08, 2.6), '#3e7d47', cx + 0.75 + Math.cos(k * 0.9) * 1.1, 6, cz + Math.sin(k * 0.9) * 1.1); f.rotation.y = -k * 0.9 + Math.PI / 2; f.rotation.x = 0.45; }
      fixo.add(g); especiais[`${x},${y}`] = g;
    }

    // ---------- postes (acendem quando escurece) ----------
    const postes = [];
    if (M.POSTE) postes.push(M.POSTE.map(tc));
    for (const x of [2, 13, 21, 29, 34]) postes.push([tc(x), 4 * MT + 0.6], [tc(x), 19 * MT - 0.6]);
    for (const x of [3, 14, 23, 33]) postes.push([tc(x), 22 * MT - 0.6]);
    const poste = new THREE.InstancedMesh(CYL(0.1, 0.14, 4.5, 6), mat('#2b2f36'), postes.length);
    const luzMat = new THREE.MeshLambertMaterial({ color: '#fff4dc', emissive: '#ffc46b', emissiveIntensity: 0 });
    const lampada = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 8, 6), luzMat, postes.length);
    postes.forEach(([x, z], k) => { m4.makeTranslation(x, 2.45, z); poste.setMatrixAt(k, m4); m4.makeTranslation(x, 4.75, z); lampada.setMatrixAt(k, m4); });
    poste.castShadow = true; raiz.add(poste, lampada);

    // ---------- carros passando nas duas ruas grandes ----------
    const faixas = [[16.5, -1], [19.5, 1], [58.5, -1], [61.5, 1]], carros = [];
    for (let k = 0; k < 6; k++) { const [z, dir] = faixas[k % 4]; carros.push({ x: -100 + rnd() * 300, z, dir, v: 5 + rnd() * 3 }); }
    const carro = new THREE.InstancedMesh(BOX(4.2, 0.9, 1.8), new THREE.MeshLambertMaterial(), carros.length);
    const capota = new THREE.InstancedMesh(juntar([[BOX(2.4, 0.75, 1.6), '#2d3642', 0], [BOX(2.5, 0.18, 1.7), '#f4f7fb', 0.45]]), new THREE.MeshLambertMaterial({ vertexColors: true }), carros.length);
    carros.forEach((c, k) => carro.setColorAt(k, C(['#b7362f', '#e8e8e8', '#2d4a7a', '#3a3a3a', '#7a8a96', '#e0a21c'][k % 6])));
    carro.castShadow = capota.castShadow = true; carro.frustumCulled = capota.frustumCulled = false; raiz.add(carro, capota);
    function moverCarros(dt) {
      q.identity();
      carros.forEach((c, k) => {
        c.x += c.dir * c.v * dt; if (c.x > 230) c.x = -120; if (c.x < -120) c.x = 230;
        m4.compose(v3.set(c.x, 0.75, c.z), q, sc3.set(1, 1, 1)); carro.setMatrixAt(k, m4);
        m4.compose(v3.set(c.x - 0.2 * c.dir, 1.55, c.z), q, sc3); capota.setMatrixAt(k, m4);
      });
      carro.instanceMatrix.needsUpdate = capota.instanceMatrix.needsUpdate = true;
    }

    // ---------- neve caindo (perto da câmera) ----------
    const NS = 2500, sp = new Float32Array(NS * 3), BX = 50, BY = 30;
    for (let k = 0; k < NS; k++) { sp[k * 3] = rnd() * BX - 5; sp[k * 3 + 1] = rnd() * BY; sp[k * 3 + 2] = rnd() * BX - 10; }
    const [fl, flx] = tela2d(32); const fg = flx.createRadialGradient(16, 16, 0, 16, 16, 16);
    fg.addColorStop(0, 'rgba(255,255,255,1)'); fg.addColorStop(1, 'rgba(255,255,255,0)'); flx.fillStyle = fg; flx.fillRect(0, 0, 32, 32);
    const neveGeo = new THREE.BufferGeometry(); neveGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const flocos = new THREE.Points(neveGeo, new THREE.PointsMaterial({ size: 3, sizeAttenuation: false, map: new THREE.CanvasTexture(fl), transparent: true, depthWrite: false, opacity: 0.9 }));
    flocos.frustumCulled = false; S.add(flocos);

    // ---------- a câmera copia o mapa da isométrica ----------
    let largura = 0, altura = 0, ultimaChave = '', mudou = 0, vivo = true, quadro = 0, antes = performance.now(), noite = false;
    function ajustarTamanho() {
      const w = mapaEl.clientWidth, h = mapaEl.clientHeight;
      if (w && h && (w !== largura || h !== altura)) { largura = w; altura = h; R.setSize(w, h, false); ultimaChave = ''; }
    }
    function lerMatriz() {
      const t = getComputedStyle(mundoEl).transform;
      if (!t || t === 'none') return null;
      const n = t.match(/-?[\d.e+-]+/g); if (!n || n.length < 6) return null;
      const [a, b, c, d, e, f] = n.slice(0, 6).map(Number);
      return { a, b, c, d, e: e + mundoEl.offsetLeft, f: f + mundoEl.offsetTop };
    }
    function camera(m) {
      const sc = Math.sqrt(Math.max(1e-6, 2 * Math.abs(m.a * m.d - m.b * m.c)));
      const cc = m.a / sc, ss = (2 * m.b) / sc, W = largura, H = altura, k = 1 / 140;
      const off = (ss * MW / 2 + cc * MH / 2) * HZ;
      cam.projectionMatrix.set(
        2 * m.a * PX / W, 0, 2 * m.c * PX / W, 2 * m.e / W - 1,
        -2 * m.b * PX / H, 2 * HZ * PX * sc / H, -2 * m.d * PX / H, 1 - 2 * m.f / H,
        -k * ss * HZ, -k * 0.5, -k * cc * HZ, k * off,
        0, 0, 0, 1);
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      // a neve cai em volta do meio da tela
      const meio = new THREE.Vector3(0, 0, 0).applyMatrix4(cam.projectionMatrixInverse);
      flocos.position.set(meio.x - 20, 0, meio.z - 20);
      flocos.scale.setScalar(1);
      return sc;
    }
    // Modo leve: num computador fraco (sem placa de vídeo), a neve e os carros param e a cidade só é desenhada de
    // novo quando a câmera mexe. Ele liga sozinho se desenhar um quadro demorar demais.
    let leve = false, tempos = [], chaveAnterior = '';
    function desenhar(agora) {
      if (!vivo) return;
      quadro = requestAnimationFrame(desenhar);
      if (!canvas.isConnected || document.hidden) return;
      const dt = Math.min(0.1, (agora - antes) / 1000);
      if (dt < 1 / 32) return;   // no máximo uns 30 quadros por segundo (os computadores da escola agradecem)
      antes = agora;
      ajustarTamanho();
      const m = lerMatriz(); if (!m || !largura) return;
      const chave = `${m.a},${m.b},${m.c},${m.d},${m.e},${m.f},${largura},${altura},${noite},${mudou}`;
      if (leve && chave === chaveAnterior) return;
      chaveAnterior = chave; mudou = 0;
      const t0 = performance.now();
      camera(m);
      if (leve) { R.render(S, cam); return; }
      moverCarros(dt);
      if (flocos.visible) {
        for (let k = 0; k < NS; k++) {
          let y = sp[k * 3 + 1] - dt * (2.2 + (k % 5) * 0.3);
          if (y < 0) y += BY;
          sp[k * 3 + 1] = y; sp[k * 3] += Math.sin(agora / 900 + k) * dt * 0.3;
        }
        neveGeo.attributes.position.needsUpdate = true;
      }
      R.render(S, cam);
      tempos.push(performance.now() - t0);
      if (tempos.length >= 20) {
        const media = tempos.reduce((x, y) => x + y, 0) / tempos.length; tempos = [];
        if (media > 18) { leve = true; flocos.visible = false; R.render(S, cam); }
      }
    }
    quadro = requestAnimationFrame(desenhar);

    return {
      canvas,
      // um prédio ou área mudou (acendeu, entrou em obra)
      atualizar(id) {
        const L = M.porLugar[id];
        if (!L) return;
        mudou++;
        if (L.telhado || L.casa) montarPredio(L);
        if (id === 'feira') montarFeira();
        if (id === 'horta') montarHorta();
      },
      arvoresCaidas(lista) {
        const nova = new Set(lista || []);
        if (nova.size === caidas.size && [...nova].every((x) => caidas.has(x))) return;
        caidas.clear(); for (const x of nova) caidas.add(x);
        posArvores(); mudou++;
        for (const k in especiais) especiais[k].visible = !caidas.has(k);
      },
      // de noite: as janelas e os postes acendem
      noite(sim) {
        if (!!sim === noite) return; noite = !!sim;
        wallMat.emissiveIntensity = noite ? 2 : 0; luzMat.emissiveIntensity = noite ? 3 : 0;
        R.setClearColor(noite ? '#1b2436' : '#e8edf3');
      },
      neve(sim) { flocos.visible = !!sim && !leve; },
      get leve() { return leve; },
      destruir() {
        vivo = false; cancelAnimationFrame(quadro);
        S.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
        for (const m of [wallMat, roofMat, luzMat, ...Object.values(mats)]) m.dispose();
        R.dispose(); canvas.remove();
      },
    };
  }

  CE.pracaNeve = { suportado, criar };
})();
