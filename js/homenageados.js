// Quem dá nome a cada computador do laboratório. O mapa (js/mapa.js) mostra na ficha e na galeria de nomes.
//
// A chave é o número do computador, o mesmo de js/maquinas.js; P é o da mesa do professor.
// Se a numeração da sala mudar, os nomes acompanham o número: confira esta lista depois do inventário.
//   nome       a pessoa homenageada, como o computador é chamado
//   origem     país e época
//   feito      uma linha sobre o que a pessoa fez
//   wikipedia  a página da pessoa na Wikipédia em inglês; se só houver em outra língua, "wikipediaEm" diz qual
//   foto       o retrato, só quando existe um de uso livre: o arquivo (src), já recortado em um quadrado com o rosto
//              no centro e guardado na pasta fotos/; se preciso, um ajuste de tom (luz e contraste; 1 é a foto como veio);
//              e o crédito (autor, licenca e a página do arquivo original no Wikimedia Commons, em fonte)
window.LAB_HOMENAGEADOS = {
  // Bancada A
  1: {
    nome: 'Florence Nightingale', origem: 'Reino Unido, 1820–1910',
    feito: 'Enfermeira que usou gráficos para reformar a saúde pública.',
    wikipedia: 'https://en.wikipedia.org/wiki/Florence_Nightingale',
    foto: { src: 'fotos/florence-nightingale.jpg',
      autor: 'Henry Hering, c. 1860', licenca: 'domínio público',
      fonte: 'https://commons.wikimedia.org/wiki/File:Florence_Nightingale_(H_Hering_NPG_x82368).jpg' },
  },
  2: {
    nome: 'W. E. B. Du Bois', origem: 'EUA, 1868–1963',
    feito: 'Sociólogo; seus gráficos de 1900 sobre a população negra são um marco da visualização de dados.',
    wikipedia: 'https://en.wikipedia.org/wiki/W._E._B._Du_Bois',
    foto: { src: 'fotos/w-e-b-du-bois.jpg', luz: 1.1,
      autor: 'James E. Purdy, 1907; restauro de Adam Cuerden', licenca: 'domínio público',
      fonte: 'https://commons.wikimedia.org/wiki/File:W.E.B._Du_Bois_by_James_E._Purdy,_1907_(3x4).jpg' },
  },
  3: {
    nome: 'Elza Berquó', origem: 'Brasil, 1925–2026',
    feito: 'Bioestatística e demógrafa; fundou o Nepo, na Unicamp, e ajudou a fundar o Cebrap.',
    wikipedia: 'https://en.wikipedia.org/wiki/Elza_Berqu%C3%B3',
  },
  4: {
    nome: 'P. C. Mahalanobis', origem: 'Índia, 1893–1972',
    feito: 'Criou a distância de Mahalanobis e fundou o Instituto Indiano de Estatística.',
    wikipedia: 'https://en.wikipedia.org/wiki/Prasanta_Chandra_Mahalanobis',
    foto: { src: 'fotos/p-c-mahalanobis.jpg',
      autor: 'autor desconhecido, antes de 1962', licenca: 'domínio público',
      fonte: 'https://commons.wikimedia.org/wiki/File:Portrait_of_Prasanta_Chandra_Mahalanobis.webp' },
  },
  5: {
    nome: 'Gladys West', origem: 'EUA, 1930–2026',
    feito: 'Matemática; seus modelos da forma da Terra estão na base do GPS.',
    wikipedia: 'https://en.wikipedia.org/wiki/Gladys_West',
    foto: { src: 'fotos/gladys-west.jpg', luz: 1.3,
      autor: 'Adrian Cadiz, Força Aérea dos EUA, 2018', licenca: 'domínio público',
      fonte: 'https://commons.wikimedia.org/wiki/File:181206-F-DT527-087_(cropped).jpg' },
  },
  6: {
    nome: 'Thomas Bayes', origem: 'Reino Unido, c. 1701–1761',
    feito: 'Pastor e matemático; o teorema de Bayes leva o seu nome.',
    wikipedia: 'https://en.wikipedia.org/wiki/Thomas_Bayes',
    foto: { src: 'fotos/thomas-bayes.jpg',
      autor: 'autor desconhecido; retrato de autenticidade incerta', licenca: 'domínio público',
      fonte: 'https://commons.wikimedia.org/wiki/File:Thomas_Bayes.gif' },
  },
  7: {
    nome: 'Arianna Rosenbluth', origem: 'EUA, 1927–2020',
    feito: 'Programou a primeira simulação com o algoritmo de Metropolis, base do Monte Carlo moderno.',
    wikipedia: 'https://en.wikipedia.org/wiki/Arianna_W._Rosenbluth',
    foto: { src: 'fotos/arianna-rosenbluth.jpg', luz: 0.96, contraste: 1.2,
      autor: 'Mrosenbluth, 2014', licenca: 'CC BY-SA 4.0',
      fonte: 'https://commons.wikimedia.org/wiki/File:Arianna_W_Rosenbluth.jpg' },
  },
  // Bancada B
  8: {
    nome: 'Gertrude Cox', origem: 'EUA, 1900–1978',
    feito: 'Referência em planejamento de experimentos; fundou o departamento de Estatística Experimental da Universidade Estadual da Carolina do Norte.',
    wikipedia: 'https://en.wikipedia.org/wiki/Gertrude_Mary_Cox',
  },
  9: {
    nome: 'C. R. Rao', origem: 'Índia, 1920–2023',
    feito: 'Do limite de Cramér–Rao e do teorema de Rao–Blackwell.',
    wikipedia: 'https://en.wikipedia.org/wiki/C._R._Rao',
    foto: { src: 'fotos/c-r-rao.jpg',
      autor: 'Prateek Karandikar, 2012', licenca: 'CC BY-SA 4.0',
      fonte: 'https://commons.wikimedia.org/wiki/File:Calyampudi_Radhakrishna_Rao_at_ISI_Chennai_(cropped).JPG' },
  },
  10: {
    nome: 'Ida B. Wells', origem: 'EUA, 1862–1931',
    feito: 'Jornalista que reuniu e publicou as estatísticas de linchamentos nos EUA.',
    wikipedia: 'https://en.wikipedia.org/wiki/Ida_B._Wells',
    foto: { src: 'fotos/ida-b-wells.jpg',
      autor: 'Mary Garrity, c. 1893; restauro de Adam Cuerden', licenca: 'domínio público',
      fonte: 'https://commons.wikimedia.org/wiki/File:Mary_Garrity_-_Ida_B._Wells-Barnett_-_Google_Art_Project_-_restoration_crop.jpg' },
  },
  11: {
    nome: 'Bulhões Carvalho', origem: 'Brasil, 1866–1940',
    feito: 'Médico; organizou o censo de 1920 e fortaleceu a estatística no Brasil.',
    wikipedia: 'https://pt.wikipedia.org/wiki/Jos%C3%A9_Luiz_Say%C3%A3o_de_Bulh%C3%B5es_Carvalho', wikipediaEm: 'português',
    foto: { src: 'fotos/bulhoes-carvalho.jpg',
      autor: 'autor não informado, início do século XX', licenca: 'domínio público',
      fonte: 'https://commons.wikimedia.org/wiki/File:Jos%C3%A9_Luiz_Say%C3%A3o_de_Bulh%C3%B5es_Carvalho.png' },
  },
  12: {
    nome: 'Bin Yu', origem: 'China e EUA, contemporânea',
    feito: 'Pesquisadora de estatística e aprendizado de máquina.',
    wikipedia: 'https://en.wikipedia.org/wiki/Bin_Yu',
    foto: { src: 'fotos/bin-yu.jpg',
      autor: 'Christopher Michel, 2024', licenca: 'CC BY 4.0',
      fonte: 'https://commons.wikimedia.org/wiki/File:BIN_YU_in_2024.jpg' },
  },
  13: {
    nome: 'Ben Kiregyera', origem: 'Uganda, contemporâneo',
    feito: 'Primeiro diretor do Centro Africano de Estatística, da ONU.',
  },
  14: {
    nome: 'Klára Dán', origem: 'Hungria e EUA, 1911–1963',
    feito: 'Klára Dán von Neumann programou as primeiras simulações de Monte Carlo no computador ENIAC.',
    wikipedia: 'https://en.wikipedia.org/wiki/Kl%C3%A1ra_D%C3%A1n_von_Neumann',
  },
  // Bancada C
  15: {
    nome: 'Elizabeth Scott', origem: 'EUA, 1917–1988',
    feito: 'Levou a estatística à astronomia e mediu a desigualdade salarial entre professoras e professores.',
    wikipedia: 'https://en.wikipedia.org/wiki/Elizabeth_Scott_(mathematician)',
  },
  16: {
    nome: 'Hirotugu Akaike', origem: 'Japão, 1927–2009',
    feito: 'Criou o critério de informação de Akaike (AIC), usado para comparar modelos.',
    wikipedia: 'https://en.wikipedia.org/wiki/Hirotugu_Akaike',
    foto: { src: 'fotos/hirotugu-akaike.jpg', luz: 1.2,
      autor: 'The Institute of Statistical Mathematics', licenca: 'CC BY-SA 4.0',
      fonte: 'https://commons.wikimedia.org/wiki/File:Akaike.jpg' },
  },
  17: {
    nome: 'Katherine Johnson', origem: 'EUA, 1918–2020',
    feito: 'Matemática da NASA; calculou trajetórias dos primeiros voos tripulados.',
    wikipedia: 'https://en.wikipedia.org/wiki/Katherine_Johnson',
    foto: { src: 'fotos/katherine-johnson.jpg',
      autor: 'NASA, 1983', licenca: 'domínio público',
      fonte: 'https://commons.wikimedia.org/wiki/File:Katherine_Johnson_1983.jpg' },
  },
  18: {
    nome: 'Pimentel Gomes', origem: 'Brasil, 1921–2004',
    feito: 'Frederico Pimentel Gomes, referência da estatística experimental na agronomia, na Esalq.',
  },
  19: {
    nome: 'Pilar Iglesias', origem: 'Chile, 1960–2007',
    feito: 'Líder da estatística bayesiana na América Latina; dá nome a um prêmio internacional da área.',
  },
  20: {
    nome: 'Al-Kindi', origem: 'Iraque, século IX',
    feito: 'Usou a frequência das letras para decifrar mensagens, um dos usos mais antigos da estatística.',
    wikipedia: 'https://en.wikipedia.org/wiki/Al-Kindi',
    foto: { src: 'fotos/al-kindi.jpg',
      autor: 'selo dos correios do Iraque, 1962', licenca: 'domínio público',
      fonte: 'https://commons.wikimedia.org/wiki/File:Stamp_IQ_1962_6f.jpg' },
  },
  21: {
    nome: 'Betty Allan', origem: 'Austrália, 1905–1952',
    feito: 'Primeira estatística da agência científica australiana.',
    wikipedia: 'https://en.wikipedia.org/wiki/Betty_Allan',
  },
  // Bancada D
  22: {
    nome: 'Dionne Price', origem: 'EUA, 1971–2024',
    feito: 'Bioestatística; primeira pessoa negra a presidir a American Statistical Association.',
    wikipedia: 'https://en.wikipedia.org/wiki/Dionne_Price',
  },
  23: {
    nome: 'John Tukey', origem: 'EUA, 1915–2000',
    feito: 'Pai da análise exploratória de dados; criou o boxplot.',
    wikipedia: 'https://en.wikipedia.org/wiki/John_Tukey',
  },
  24: {
    nome: 'Atinuke Adebanji', origem: 'Nigéria e Gana, contemporânea',
    feito: 'Primeira professora titular de estatística de Gana.',
    wikipedia: 'https://en.wikipedia.org/wiki/Atinuke_Olusola_Adebanji',
    foto: { src: 'fotos/atinuke-adebanji.jpg', luz: 1.12,
      autor: 'Gyanford, 2024', licenca: 'CC0',
      fonte: 'https://commons.wikimedia.org/wiki/File:Atinuke_Olusola_Adebanji.jpg' },
  },
  25: {
    nome: 'Pao-Lu Hsu', origem: 'China, 1910–1970',
    feito: 'Fundador da probabilidade e da estatística modernas na China.',
    wikipedia: 'https://en.wikipedia.org/wiki/Pao-Lu_Hsu',
    foto: { src: 'fotos/pao-lu-hsu.jpg',
      autor: 'autor desconhecido, até 1963', licenca: 'domínio público',
      fonte: 'https://commons.wikimedia.org/wiki/File:%E8%A8%B1%E5%AF%B6%E9%A8%84.jpg' },
  },
  26: {
    nome: 'Kirstine Smith', origem: 'Dinamarca, 1878–1939',
    feito: 'Criou o planejamento ótimo de experimentos em sua tese de 1918.',
    wikipedia: 'https://en.wikipedia.org/wiki/Kirstine_Smith',
    foto: { src: 'fotos/kirstine-smith.jpg', contraste: 1.25,
      autor: 'autor desconhecido, c. 1897', licenca: 'domínio público',
      fonte: 'https://commons.wikimedia.org/wiki/File:Kirstine_Smith_in_app._1896-1897.jpg' },
  },
  27: {
    nome: 'Ross Ihaka', origem: 'Nova Zelândia, contemporâneo',
    feito: 'Cocriador do R, a linguagem da estatística; de ascendência maori.',
    wikipedia: 'https://en.wikipedia.org/wiki/Ross_Ihaka',
    foto: { src: 'fotos/ross-ihaka.jpg', luz: 1.25,
      autor: 'Kristina D. C. Hoeppner, 2010', licenca: 'CC BY-SA 2.0',
      fonte: 'https://commons.wikimedia.org/wiki/File:Ross_Ihaka_(5189180796).jpg' },
  },
  28: {
    nome: 'Stanislaw Ulam', origem: 'Polônia e EUA, 1909–1984',
    feito: 'Matemático que inventou o método de Monte Carlo.',
    wikipedia: 'https://en.wikipedia.org/wiki/Stanis%C5%82aw_Ulam',
    foto: { src: 'fotos/stanislaw-ulam.jpg',
      autor: 'Los Alamos National Laboratory, c. 1945', licenca: 'uso livre com atribuição',
      fonte: 'https://commons.wikimedia.org/wiki/File:Stanislaw_Ulam.tif' },
  },
  // Mesa do professor
  P: {
    nome: 'David Blackwell', origem: 'EUA, 1919–2010',
    feito: 'Do teorema de Rao–Blackwell; primeiro negro na Academia Nacional de Ciências dos EUA e professor célebre.',
    wikipedia: 'https://en.wikipedia.org/wiki/David_Blackwell',
    foto: { src: 'fotos/david-blackwell.jpg',
      autor: 'George Bergman, 1999', licenca: 'CC BY-SA 4.0',
      fonte: 'https://commons.wikimedia.org/wiki/File:David_Blackwell_1999_(re-scanned,_cropped).jpg' },
  },
};
