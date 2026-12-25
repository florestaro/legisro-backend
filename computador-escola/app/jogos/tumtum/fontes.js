// Gerado da pesquisa (pesquisa.json): [fonte, endereço, 1 = confirma o valor | 0 = indireta]. Só páginas abertas e lidas.
const FONTES = {
"Você (adulto em repouso)": [
"MedlinePlus",
"https://medlineplus.gov/ency/article/003399.htm",
1
],
"Recém-nascido": [
"MedlinePlus",
"https://medlineplus.gov/ency/article/003399.htm",
1
],
"Bebê de 6 meses": [
"MedlinePlus",
"https://medlineplus.gov/ency/article/003399.htm",
1
],
"Criança de 2 anos": [
"MedlinePlus",
"https://medlineplus.gov/ency/article/003399.htm",
1
],
"Criança de 5 anos": [
"MedlinePlus",
"https://medlineplus.gov/ency/article/003399.htm",
1
],
"Criança de 10 anos": [
"MedlinePlus",
"https://medlineplus.gov/ency/article/003399.htm",
1
],
"Adolescente": [
"MedlinePlus",
"https://medlineplus.gov/ency/article/003399.htm",
1
],
"Idoso em repouso": [
"MedlinePlus",
"https://medlineplus.gov/ency/article/003399.htm",
1
],
"Atleta de resistência em repouso": [
"MedlinePlus",
"https://medlineplus.gov/ency/article/003399.htm",
1
],
"Adulto em sono profundo": [
"Artigo científico (2018)",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC5914741/",
1
],
"Gestante em repouso": [
"Green et al. (2020)",
"https://ora.ox.ac.uk/objects/uuid:5d673fd7-b17a-42a2-881f-67bdf450fede",
1
],
"Apneísta mergulhando": [
"Ferrigno et al. (1997)",
"https://pubmed.ncbi.nlm.nih.gov/9338438/",
0
],
"Gato": [
"MSD Veterinary Manual",
"https://www.msdvetmanual.com/reference-values-and-conversion-tables/reference-guides/resting-heart-rates",
1
],
"Gato dormindo": [
"UC Davis (2024)",
"https://cvet.sf.ucdavis.edu/sites/g/files/dgvnsk13661/files/inline-files/CVET%20Vital%20Signs%2006_2024.pdf",
0
],
"Cachorro pequeno": [
"UC Davis (2024)",
"https://cvet.sf.ucdavis.edu/sites/g/files/dgvnsk13661/files/inline-files/CVET%20Vital%20Signs%2006_2024.pdf",
1
],
"Cachorro grande": [
"MSD Veterinary Manual",
"https://www.msdvetmanual.com/reference-values-and-conversion-tables/reference-guides/resting-heart-rates",
1
],
"Cachorro filhote": [
"UC Davis (2024)",
"https://cvet.sf.ucdavis.edu/sites/g/files/dgvnsk13661/files/inline-files/CVET%20Vital%20Signs%2006_2024.pdf",
1
],
"Cavalo": [
"MSD Veterinary Manual",
"https://www.msdvetmanual.com/reference-values-and-conversion-tables/reference-guides/resting-heart-rates",
1
],
"Pônei": [
"Manohar et al. (1984)",
"https://pubmed.ncbi.nlm.nih.gov/6422805/",
1
],
"Burro": [
"Penn State Extension",
"https://extension.psu.edu/recognizing-a-healthy-donkey",
1
],
"Mula": [
"Artigo científico (2025)",
"https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12382771/",
1
],
"Vaca": [
"MSD Veterinary Manual",
"https://www.msdvetmanual.com/reference-values-and-conversion-tables/reference-guides/resting-heart-rates",
1
],
"Bezerro": [
"UC Davis (2024)",
"https://cvet.sf.ucdavis.edu/sites/g/files/dgvnsk13661/files/inline-files/CVET%20Vital%20Signs%2006_2024.pdf",
1
],
"Touro": [
"MSD Veterinary Manual",
"https://www.msdvetmanual.com/reference-values-and-conversion-tables/reference-guides/resting-heart-rates",
1
],
"Porco": [
"MSD Veterinary Manual",
"https://www.msdvetmanual.com/reference-values-and-conversion-tables/reference-guides/resting-heart-rates",
1
],
"Ovelha": [
"MSD Veterinary Manual",
"https://www.msdvetmanual.com/reference-values-and-conversion-tables/reference-guides/resting-heart-rates",
1
],
"Cordeiro": [
"UC Davis (2024)",
"https://cvet.sf.ucdavis.edu/sites/g/files/dgvnsk13661/files/inline-files/CVET%20Vital%20Signs%2006_2024.pdf",
1
],
"Cabra": [
"MSD Veterinary Manual",
"https://www.msdvetmanual.com/reference-values-and-conversion-tables/reference-guides/resting-heart-rates",
1
],
"Lhama": [
"UC Davis (2024)",
"https://cvet.sf.ucdavis.edu/sites/g/files/dgvnsk13661/files/inline-files/CVET%20Vital%20Signs%2006_2024.pdf",
1
],
"Alpaca": [
"UC Davis (2024)",
"https://cvet.sf.ucdavis.edu/sites/g/files/dgvnsk13661/files/inline-files/CVET%20Vital%20Signs%2006_2024.pdf",
1
],
"Camelo": [
"Alshamsi et al. (2026)",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC13663444/",
1
],
"Dromedário": [
"Alshamsi et al. (2026)",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC13663444/",
1
],
"Iaque": [
"Jing et al. (2022)",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC9092367/",
1
],
"Coelho": [
"MSD Veterinary Manual",
"https://www.msdvetmanual.com/reference-values-and-conversion-tables/reference-guides/resting-heart-rates",
1
],
"Porquinho-da-índia": [
"MSD Veterinary Manual",
"https://www.msdvetmanual.com/reference-values-and-conversion-tables/reference-guides/resting-heart-rates",
1
],
"Hamster": [
"MSD Veterinary Manual",
"https://www.msdvetmanual.com/reference-values-and-conversion-tables/reference-guides/resting-heart-rates",
1
],
"Hamster hibernando": [
"Estudo de telemetria em hamster-sírio",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC3798792/",
0
],
"Gerbil": [
"Artigo científico",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC7271187/",
1
],
"Camundongo": [
"MSD Veterinary Manual",
"https://www.msdvetmanual.com/reference-values-and-conversion-tables/reference-guides/resting-heart-rates",
1
],
"Rato de laboratório": [
"MSD Veterinary Manual",
"https://www.msdvetmanual.com/reference-values-and-conversion-tables/reference-guides/resting-heart-rates",
1
],
"Chinchila": [
"Artigo científico",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC7271187/",
0
],
"Furão": [
"Smith & Bishop (1985)",
"https://pubmed.ncbi.nlm.nih.gov/3160888/",
1
],
"Galinha": [
"MSD Veterinary Manual",
"https://www.msdvetmanual.com/reference-values-and-conversion-tables/reference-guides/resting-heart-rates",
1
],
"Pintinho": [
"MSD Veterinary Manual",
"https://www.msdvetmanual.com/reference-values-and-conversion-tables/reference-guides/resting-heart-rates",
1
],
"Peru": [
"UC Davis (2024)",
"https://cvet.sf.ucdavis.edu/sites/g/files/dgvnsk13661/files/inline-files/CVET%20Vital%20Signs%2006_2024.pdf",
0
],
"Pato": [
"Cinar et al. (1996)",
"https://pubmed.ncbi.nlm.nih.gov/8980825/",
0
],
"Calopsita": [
"Artigo científico",
"https://sicb.org/?p=24206",
1
],
"Papagaio": [
"Merck Veterinary Manual",
"https://www.merckvetmanual.com/exotic-and-laboratory-animals/pet-birds/management-of-pet-birds",
0
],
"Elefante-africano": [
"MSD Veterinary Manual",
"https://www.msdvetmanual.com/reference-values-and-conversion-tables/reference-guides/resting-heart-rates",
1
],
"Elefante-asiático": [
"MSD Veterinary Manual",
"https://www.msdvetmanual.com/reference-values-and-conversion-tables/reference-guides/resting-heart-rates",
1
],
"Hipopótamo": [
"Thomsen et al. (2025)",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC12665947/",
0
],
"Zebra": [
"Adin et al. (2007)",
"https://pubmed.ncbi.nlm.nih.gov/17269879/",
0
],
"Leão": [
"Scharling et al. (2024)",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC11607619/",
1
],
"Onça-pintada": [
"Assoni et al. (2026)",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC12947326/",
0
],
"Guepardo": [
"Schumacher et al. (2003)",
"https://pubmed.ncbi.nlm.nih.gov/15077711/",
0
],
"Lince": [
"Rockhill et al. (2011)",
"https://pubmed.ncbi.nlm.nih.gov/22204051/",
0
],
"Macaco-rhesus": [
"MSD Veterinary Manual",
"https://www.msdvetmanual.com/multimedia/table/normal-vital-parameter-reference-ranges-for-nonhuman-primates",
1
],
"Mico-de-cheiro": [
"MSD Veterinary Manual",
"https://www.msdvetmanual.com/multimedia/table/normal-vital-parameter-reference-ranges-for-nonhuman-primates",
1
],
"Sagui": [
"MSD Veterinary Manual",
"https://www.msdvetmanual.com/multimedia/table/normal-vital-parameter-reference-ranges-for-nonhuman-primates",
1
],
"Preguiça": [
"Silva et al. (2005)",
"https://pubmed.ncbi.nlm.nih.gov/16302104/",
1
],
"Tamanduá-bandeira": [
"Pereira et al. (2024)",
"https://pubmed.ncbi.nlm.nih.gov/39546062/",
0
],
"Tatu": [
"Kluyber et al. (2020)",
"https://pubmed.ncbi.nlm.nih.gov/33480527/",
0
],
"Anta": [
"Foerster et al. (2000)",
"https://pubmed.ncbi.nlm.nih.gov/10813616/",
0
],
"Capivara": [
"de Lima et al. (2025)",
"https://pubmed.ncbi.nlm.nih.gov/41174135/",
0
],
"Alce": [
"Lamglait et al. (2021)",
"https://pubmed.ncbi.nlm.nih.gov/34130416/",
0
],
"Rena": [
"Timisjärvi et al. (2002)",
"https://pubmed.ncbi.nlm.nih.gov/553184/",
0
],
"Urso-pardo ativo": [
"Jørgensen et al. (2020)",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC6959366/",
1
],
"Urso hibernando": [
"Laske et al. (2017)",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC5240622/",
1
],
"Urso-negro em repouso": [
"Tøien et al. (2011)",
"https://pubmed.ncbi.nlm.nih.gov/21330544/",
0
],
"Gambá": [
"Gabrielsen & Smith (1985)",
"https://pubmed.ncbi.nlm.nih.gov/3993399/",
1
],
"Esquilo-do-ártico hibernando": [
"Artigo científico",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC12228421/",
1
],
"Marmota": [
"Zatzman & Thornhill (1987)",
"https://pubmed.ncbi.nlm.nih.gov/3621978/",
1
],
"Musaranho": [
"Jürgens et al. (1996)",
"https://pubmed.ncbi.nlm.nih.gov/9110952/",
0
],
"Musaranho-pigmeu em susto": [
"Jürgens et al. (1996)",
"https://pubmed.ncbi.nlm.nih.gov/9110952/",
1
],
"Morcego voando": [
"Max Planck Society (2024)",
"https://www.mpg.de/22168023/0704-ornr-researchers-measure-heartbeats-of-bats-during-flight-987453-x",
1
],
"Beija-flor em torpor noturno": [
"Artigo científico",
"https://www.smithsonianmag.com/smart-news/hummingbirds-andes-go-chilly-extremes-good-nights-sleep-180975767/",
1
],
"Falcão": [
"Rodríguez et al. (2004)",
"https://pubmed.ncbi.nlm.nih.gov/15283429/",
0
],
"Avestruz": [
"Rezakhani et al. (2007)",
"https://pubmed.ncbi.nlm.nih.gov/17665766/",
0
],
"Albatroz em repouso": [
"Sakamoto et al. (2013)",
"https://pubmed.ncbi.nlm.nih.gov/23661772/",
0
],
"Pinguim-imperador em mergulho longo": [
"Scripps Institution of Oceanography (2008)",
"https://scripps.ucsd.edu/news/research-highlight-beat-goes-on%C3%A2%E2%82%AC%C2%A6-barely",
1
],
"Baleia-azul na superfície": [
"Goldbogen et al. (2019)",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC6911174/",
1
],
"Baleia-azul mergulhando": [
"Goldbogen et al. (2019)",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC6911174",
1
],
"Narval em repouso": [
"Williams et al. (2017)",
"https://www.sciencedaily.com/releases/2017/12/171207141726.htm",
1
],
"Golfinho": [
"Fahlman et al. (2019)",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC6565721/",
1
],
"Golfinho mergulhando": [
"Houser et al. (2010)",
"https://pubmed.ncbi.nlm.nih.gov/20008362/",
1
],
"Foca em terra": [
"Lapierre et al. (2004)",
"https://pubmed.ncbi.nlm.nih.gov/15472020/",
0
],
"Foca mergulhando": [
"Zapol et al. (1979)",
"https://pubmed.ncbi.nlm.nih.gov/511722/",
1
],
"Leão-marinho": [
"McDonald & Ponganis (2014)",
"https://pubmed.ncbi.nlm.nih.gov/24790100/",
0
],
"Elefante-marinho mergulhando": [
"Hindell & Lea (1998)",
"https://pubmed.ncbi.nlm.nih.gov/9472815/",
1
],
"Cação": [
"Agnisola et al. (2003)",
"https://pubmed.ncbi.nlm.nih.gov/12905117/",
1
],
"Salmão": [
"Sandrelli & Gamperl (2023)",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC10560559/",
1
],
"Truta": [
"Ekström et al. (2019)",
"https://pubmed.ncbi.nlm.nih.gov/26896548/",
1
],
"Bacalhau": [
"Lurman et al. (2012)",
"https://pubmed.ncbi.nlm.nih.gov/22899537/",
1
],
"Peixe antártico": [
"Joyce et al. (2018)",
"https://pubmed.ncbi.nlm.nih.gov/29967219/",
1
],
"Lagosta": [
"Gutzler & Watson (2022)",
"https://doi.org/10.21203/rs.3.rs-1257827/v1",
0
],
"Caranguejo": [
"Adamczewska & Morris (1994)",
"https://pubmed.ncbi.nlm.nih.gov/9317757/",
0
],
"Mexilhão": [
"Bakhmet et al. (2021)",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC8162556/",
1
],
"Sapo": [
"University of Wisconsin-Milwaukee",
"https://uwm.edu/safety-assurances/programs/research-compliance/animal-care-program/training-education/training-manual/amphibians/",
0
],
"Rã": [
"University of Wisconsin-Milwaukee",
"https://uwm.edu/safety-assurances/programs/research-compliance/animal-care-program/training-education/training-manual/amphibians/",
1
],
"Rã-da-floresta congelada": [
"National Park Service",
"https://www.nps.gov/gaar/learn/nature/wood-frog-page-2.htm",
1
],
"Axolote": [
"Artigo científico (2024)",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC11116527/",
1
],
"Jacaré": [
"Georgia Institute of Technology (2021)",
"https://news.gatech.edu/news/2021/02/15/study-finds-alligator-hearts-keep-beating-no-matter-what",
0
],
"Crocodilo": [
"Franklin & Axelsson (1994)",
"https://pubmed.ncbi.nlm.nih.gov/9317783/",
0
],
"Iguana": [
"Hernandez et al. (2011)",
"https://pubmed.ncbi.nlm.nih.gov/22023131/",
1
],
"Lagarto": [
"UC Davis (2024)",
"https://cvet.sf.ucdavis.edu/sites/g/files/dgvnsk13661/files/inline-files/CVET%20Vital%20Signs%2006_2024.pdf",
1
],
"Jiboia": [
"Wang et al. (2001)",
"https://pubmed.ncbi.nlm.nih.gov/11707504/",
1
],
"Cascavel": [
"Ferguson & Thornton (1984)",
"https://pubmed.ncbi.nlm.nih.gov/6141028/",
0
],
"Tartaruga-verde mergulhando": [
"Estudo de campo em tartaruga-verde",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC7055368/",
1
],
"Tartaruga-de-couro": [
"Southwood et al. (1999)",
"https://pubmed.ncbi.nlm.nih.gov/10101109/",
1
],
"Abelha em repouso": [
"Wang & Chahl (2025)",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC12236128/",
1
],
"Barata": [
"Wang & Chahl (2025)",
"https://pmc.ncbi.nlm.nih.gov/articles/PMC12236128/",
0
],
"Lagarta de mariposa": [
"Smits (2000)",
"https://pubmed.ncbi.nlm.nih.gov/10607546/",
1
]
};
if (typeof module !== 'undefined') module.exports = { FONTES };
