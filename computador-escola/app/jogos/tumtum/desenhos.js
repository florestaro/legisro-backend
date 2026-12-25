// Cada desenho usa uma silhueta de silhuetas.js. s = tamanho relativo, mar = fica na água.
const DESENHOS = {};
for (const k of Object.keys(SILHUETAS)) DESENHOS[k] = { img: k };
for (const k of ['baleia', 'cachalote', 'orca', 'golfinho', 'foca', 'morsa', 'peixeboi', 'peixe', 'tubarao', 'arraia', 'polvo', 'lula', 'lagosta', 'caranguejo', 'concha']) DESENHOS[k].mar = 1;
// mexilhão/ostra (desenho próprio: a silhueta original ficava irreconhecível)
SILHUETAS.concha = btoa('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="80" viewBox="0 0 100 80"><path d="M50 78L34 74 12 50Q4 36 14 30Q18 16 32 16Q40 2 50 6Q60 2 68 16Q82 16 86 30Q96 36 88 50L66 74Z"/></svg>');
DESENHOS.crianca = { img: 'humano', s: .72 };
// bebê engatinhando (desenho próprio: não há silhueta)
SILHUETAS.bebe = btoa('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" viewBox="0 0 120 80"><circle cx="30" cy="30" r="22"/><ellipse cx="72" cy="46" rx="33" ry="19"/><g fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round"><path stroke-width="12" d="M50 48L44 74H34"/><path stroke-width="15" d="M84 52L92 72H112"/><path stroke-width="10" d="M62 54L58 73"/></g></svg>');
DESENHOS.bebe = { img: 'bebe', s: .7 };
if (typeof module !== 'undefined') module.exports = { DESENHOS };
