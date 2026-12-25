// Uma linha por referência: nome | batimentos por MINUTO | desenho | curiosidade (opcional)
// Valores TÍPICOS e aproximados, adulto em repouso salvo indicação. Mudam com tamanho,
// temperatura, estresse e método de medição. Para acrescentar, basta escrever uma linha.
// Animais de sangue frio: valores em temperatura ambiente confortável.
const GRUPOS = {
'Gente': `
Você (adulto em repouso)|70|humano|A faixa normal vai de 60 a 100 por minuto.
Recém-nascido|140|bebe|O coração de um bebê bate o dobro do de um adulto.
Bebê de 6 meses|130|bebe
Criança de 2 anos|115|crianca
Criança de 5 anos|100|crianca
Criança de 10 anos|85|crianca
Adolescente|75|humano
Idoso em repouso|72|idoso
Atleta de resistência em repouso|45|corredor|O coração treinado bombeia mais sangue a cada batida.
Ciclista profissional dormindo|35|humano
Adulto em sono profundo|60|humano
Adulto caminhando|100|humano
Adulto correndo forte|165|corredor
Jovem de 20 anos no esforço máximo|200|corredor|Estimativa comum: 220 menos a idade.
Feto no terceiro trimestre|140|bebe
Gestante em repouso|85|humano
Apneísta mergulhando|35|humano|O reflexo de mergulho desacelera o coração.
`,
'Casa e fazenda': `
Gato|130|gato
Gato filhote|220|gato
Gato dormindo|120|gato
Cachorro pequeno|120|cao|Entre os cães, os pequenos costumam ter o pulso mais rápido.
Cachorro grande|75|cao
Cachorro filhote|150|cao
Cão galgo de corrida em repouso|60|cao
Cavalo|36|cavalo|Cavalo de corrida pode passar de 220 no galope.
Cavalo galopando|220|cavalo
Potro recém-nascido|90|cavalo
Pônei|45|cavalo
Burro|44|cavalo
Mula|40|cavalo
Vaca|65|vaca
Bezerro|110|vaca
Touro|50|vaca
Búfalo-d'água|50|bufalo
Porco|80|porco
Leitão|210|porco
Ovelha|75|ovelha
Cordeiro|120|ovelha
Cabra|80|cabra
Lhama|70|camelo
Alpaca|75|camelo
Camelo|35|camelo
Dromedário|40|camelo
Iaque|60|vaca
Coelho|240|coelho
Porquinho-da-índia|250|roedor
Hamster|400|roedor
Hamster hibernando|8|roedor|Na hibernação quase tudo no corpo desacelera.
Gerbil|360|roedor
Camundongo|600|roedor
Rato de laboratório|350|roedor
Chinchila|140|roedor
Furão|300|furao
Galinha|300|galinha
Pintinho|350|passaro
Peru|150|galinha
Pato|190|pato
Ganso|100|pato
Pombo|180|pombo
Codorna|350|passaro
Canário|800|passaro
Periquito-australiano|400|passaro
Calopsita|300|passaro
Papagaio|200|papagaio
Arara|150|papagaio
Cacatua|170|papagaio
Peixinho-dourado|40|peixe
`,
'Selva e savana': `
Elefante-africano|30|elefante
Elefante-asiático|30|elefante
Girafa|60|girafa|Precisa de pressão alta para levar sangue até a cabeça.
Rinoceronte|40|rinoceronte
Hipopótamo|45|hipopotamo
Zebra|45|zebra
Antílope gnu|60|cabra
Leão|70|felino
Tigre|56|tigre
Onça-pintada|70|onca
Leopardo|70|felino
Guepardo|120|guepardo
Guepardo em disparada|220|guepardo
Puma|60|felino
Lince|130|gato
Hiena|60|cao
Lobo|70|lobo
Coiote|90|cao
Raposa|120|raposa
Chacal|90|cao
Cão-selvagem-africano|90|cao
Gorila|70|gorila
Chimpanzé|75|macaco
Orangotango|75|macaco
Babuíno|90|macaco
Macaco-rhesus|150|macaco
Mico-de-cheiro|225|macaco
Sagui|250|macaco
Lêmure|160|macaco
Preguiça|70|preguica
Tamanduá-bandeira|75|tamandua
Tatu|80|tatu
Anta|45|porco
Capivara|100|capivara
Queixada|80|porco
Veado|70|veado
Alce|40|veado
Rena|50|veado
Bisão|50|bisao
Urso-pardo ativo|80|urso
Urso hibernando|20|urso|No inverno já se mediram só 10 por minuto.
Urso-negro em repouso|50|urso
Urso-polar|46|urso
Panda-gigante|80|panda
Guaxinim|140|guaxinim
Gambá|200|furao
Lontra|160|lontra
Texugo|120|furao
Canguru-vermelho|65|canguru
Coala|75|coala
Vombate|70|coala
Ornitorrinco|140|furao
Equidna|70|ourico
Ouriço|190|ourico
Ouriço hibernando|10|ourico
Porco-espinho|180|ourico
Esquilo|350|esquilo
Esquilo-do-ártico hibernando|5|esquilo
Tâmia (esquilo listrado)|660|esquilo
Marmota|130|roedor
Marmota hibernando|5|roedor
Castor|90|castor
Doninha|400|furao
Toupeira|300|roedor
Musaranho|800|musaranho|Come quase sem parar para sustentar esse ritmo.
Musaranho-pigmeu em susto|1200|musaranho|20 batidas por segundo.
Morcego em repouso|250|morcego
Morcego voando|900|morcego
Morcego hibernando|12|morcego
`,
'Céu': `
Beija-flor voando|1200|beijaflor|Pode passar de 20 batidas por segundo.
Beija-flor em repouso|500|beijaflor
Beija-flor em torpor noturno|50|beijaflor|À noite ele quase desliga para poupar energia.
Chapim|700|passaro
Pardal|460|passaro
Tentilhão|600|passaro
Andorinha|600|passaro
Pisco-de-peito-ruivo|550|passaro
Sabiá|440|passaro
Estorninho|400|passaro
Gaivota|300|gaivota
Corvo|300|corvo
Gralha|340|corvo
Coruja|220|coruja
Coruja-das-neves|160|coruja
Águia|120|aguia
Falcão|350|aguia
Gavião|250|aguia
Urubu|100|aguia
Cisne|80|pato
Cegonha|170|garca
Garça|180|garca
Flamingo|150|flamingo
Avestruz|40|avestruz
Ema|60|avestruz
Emu|45|avestruz
Albatroz em repouso|80|gaivota
Pinguim-imperador em terra|72|pinguim
Pinguim-imperador em mergulho longo|6|pinguim|Registro em estudo de campo: cai para poucas batidas.
`,
'Mar e rios': `
Baleia-azul na superfície|30|baleia|Logo após o mergulho ela acelera para se reoxigenar.
Baleia-azul mergulhando|6|baleia|Já se mediu apenas 2 por minuto num mergulho.
Baleia-jubarte|15|baleia
Baleia-fin|20|baleia
Baleia-cinzenta|20|baleia
Cachalote|15|cachalote
Orca|60|orca
Beluga|80|golfinho
Narval em repouso|60|golfinho
Golfinho|45|golfinho
Golfinho mergulhando|50|golfinho
Boto|120|golfinho
Peixe-boi|55|peixeboi
Foca em terra|100|foca
Foca mergulhando|15|foca
Leão-marinho|90|foca
Elefante-marinho mergulhando|30|foca
Morsa|70|morsa
Lontra-marinha|130|lontra
Tubarão-branco|30|tubarao
Tubarão-baleia|12|tubarao
Cação|40|tubarao
Arraia|35|arraia
Atum|90|peixe
Salmão|50|peixe
Truta|60|peixe
Carpa|35|peixe
Bacalhau|40|peixe
Enguia|50|cobra
Bagre|45|peixe
Peixe-zebra|140|peixe
Peixe antártico|15|peixe
Polvo|40|polvo|Tem três corações.
Lula|70|lula|Também tem três corações.
Lagosta|80|lagosta
Caranguejo|100|caranguejo
Camarão|180|lagosta
Pulga-d'água (Daphnia)|300|inseto|O coração aparece no microscópio.
Mexilhão|16|concha
Ostra|30|concha
`,
'Sangue frio e miúdos': `
Sapo|45|sapo
Rã|50|sapo
Rã-da-floresta congelada|0|sapo|O coração para por semanas e volta quando descongela.
Salamandra|45|salamandra
Axolote|45|salamandra
Jacaré|40|jacare
Jacaré parado na água fria|8|jacare
Crocodilo|35|jacare
Iguana|45|lagarto
Lagarto|60|lagarto
Camaleão|60|camaleao
Dragão-de-komodo|40|lagarto
Jiboia|30|cobra
Píton|25|cobra
Píton digerindo|60|cobra|Depois de uma refeição o coração trabalha muito mais.
Cascavel|40|cobra
Tartaruga-verde mergulhando|10|tartaruga
Tartaruga-de-couro|25|tartaruga
Jabuti|20|jabuti
Tartaruga-gigante|10|jabuti
Tuatara|8|lagarto
Caracol|40|caracol
Abelha em repouso|100|inseto
Barata|90|inseto
Mosca-das-frutas|300|inseto
Lagarta de mariposa|35|caracol
Tarântula|40|aranha
Aranha-saltadora|150|aranha
Minhoca|20|cobra|Em vez de um coração, tem arcos que bombeiam.
`
};
const BANCO = Object.entries(GRUPOS).flatMap(([grupo, texto]) =>
  texto.trim().split('\n').map(l => {
    const [nome, bpm, desenho, nota] = l.split('|');
    return { nome, bpm: +bpm, desenho, nota: nota || '', grupo };
  }));
const embaralhar = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Quatro alternativas bem separadas entre si (nunca duas parecidas).
function alternativas(bpm) {
  if (!bpm) return embaralhar([0, 5, 20, 60]);
  const passo = 1.7 + Math.random() * .5;
  let abaixo = Math.random() * 4 | 0;             // posição da certa entre as quatro
  while (abaixo && bpm / passo ** abaixo < 2) abaixo--;   // evita opções iguais nos muito lentos
  return embaralhar([0, 1, 2, 3].map(i => {
    if (i === abaixo) return bpm;
    const v = bpm * passo ** (i - abaixo);
    return v > 100 ? Math.round(v / 10) * 10 : Math.max(1, Math.round(v));
  }));
}

if (typeof module !== 'undefined') module.exports = { BANCO, GRUPOS, alternativas };
